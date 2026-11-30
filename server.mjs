import 'dotenv/config'
import express from 'express'
import { readFileSync } from 'node:fs'
import { GoogleGenAI } from '@google/genai'

const app = express()
const port = process.env.PORT || 3001
const products = JSON.parse(readFileSync(new URL('./public/data/products.json', import.meta.url), 'utf8'))

app.use(express.json({ limit: '10kb' }))

const catalogSearchTool = {
  type: 'function',
  name: 'search_craft_catalog',
  description: 'Search the approved craft materials catalogue. Use this tool before recommending items.',
  parameters: {
    type: 'object',
    properties: {
      keywords: {
        type: 'array',
        items: { type: 'string' },
        description: 'Craft materials or project terms to find in the catalogue.',
      },
    },
    required: ['keywords'],
  },
}

function searchCraftCatalog(argumentsObject = {}) {
  const keywords = Array.isArray(argumentsObject.keywords)
    ? argumentsObject.keywords.map(value => String(value).toLowerCase()).filter(Boolean)
    : []
  const matches = products.filter(product => {
    const searchableText = [product.name, product.description, ...(product.tags || [])].join(' ').toLowerCase()
    return keywords.some(keyword => searchableText.includes(keyword))
  })
  return matches.length ? matches : products
}

function findRelatedProducts(text) {
  const ignoredWords = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'small', 'make', 'want', 'like', 'from', 'into', 'some', 'have', 'desk'])
  const keywords = String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length > 2 && !ignoredWords.has(word))
  return products
    .map(product => {
      const searchableText = [product.name, product.description, ...(product.tags || [])].join(' ').toLowerCase()
      const score = keywords.filter(keyword => searchableText.includes(keyword)).length
      return { product, score }
    })
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(result => result.product)
}

function readJsonOutput(outputText) {
  const text = String(outputText || '').trim()
  const jsonText = text.startsWith('{') ? text : (text.match(/\{[\s\S]*\}/) || [])[0]
  if (!jsonText) throw new Error('The AI did not return a project plan.')
  return JSON.parse(jsonText)
}

function createSafePlan(plan, craftRequest) {
  const materials = Array.isArray(plan.materials) ? plan.materials : []
  const approvedMaterials = materials.flatMap(item => {
    const product = products.find(entry => entry.id === Number(item.product_id))
    if (!product) return []
    const quantity = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)))
    return [{ ...product, quantity, reason: String(item.reason || 'Suggested for this project.') }]
  })
  const relatedProducts = findRelatedProducts([craftRequest, plan.title, plan.description].join(' '))
  const targetCount = Math.min(5, relatedProducts.length)
  for (const product of relatedProducts) {
    if (approvedMaterials.length >= targetCount) break
    if (approvedMaterials.some(item => item.id === product.id)) continue
    approvedMaterials.push({
      ...product,
      quantity: 1,
      reason: 'A complementary material from the catalogue for this project.',
    })
  }
  return {
    title: String(plan.title || 'Your craft idea'),
    description: String(plan.description || 'A simple handmade project using materials from our catalogue.'),
    steps: Array.isArray(plan.steps) ? plan.steps.slice(0, 5).map(String) : [],
    materials: approvedMaterials,
  }
}

app.post('/api/agent/recommend', async (request, response) => {
  const craftRequest = String(request.body?.request || '').trim()
  if (!craftRequest) return response.status(400).json({ message: 'Describe the craft you would like to make.' })
  if (craftRequest.length > 500) return response.status(400).json({ message: 'Please keep the craft description under 500 characters.' })
  if (!process.env.GEMINI_API_KEY) return response.status(503).json({ message: 'Add your Gemini API key to the .env file, then restart the AI server.' })

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
    const prompt = [
      'You are CraftMate, a practical craft-planning assistant.',
      'The customer request is: ' + craftRequest,
      'Use the search_craft_catalog function before choosing materials. Recommend only product IDs returned by that function; do not invent catalogue items.',
      'There is no on-hand stock. The shop sources materials after an order request, so do not discuss stock availability.',
      'Return only one JSON object with this shape: {"title":"...","description":"...","steps":["..."],"materials":[{"product_id":1,"quantity":1,"reason":"..."}]}.',
      'Suggest 2 to 5 distinct useful catalogue products when the catalogue supports the request. Include the materials needed to decorate and assemble the project, not just its main base. Quantities must be positive whole numbers. Keep the project suitable for a beginner.',
    ].join('\n')
    const history = [{ type: 'user_input', content: [{ type: 'text', text: prompt }] }]
    let interaction

    for (let round = 0; round < 4; round += 1) {
      interaction = await ai.interactions.create({
        model,
        store: false,
        input: history,
        tools: [catalogSearchTool],
      })
      const functionResults = []
      for (const step of interaction.steps || []) {
        history.push(step)
        if (step.type === 'function_call' && step.name === 'search_craft_catalog') {
          const catalogResults = searchCraftCatalog(step.arguments)
          const functionResult = {
            type: 'function_result',
            name: step.name,
            call_id: step.id,
            result: [{ type: 'text', text: JSON.stringify(catalogResults) }],
          }
          history.push(functionResult)
          functionResults.push(functionResult)
        }
      }
      if (functionResults.length === 0) break
    }

    const plan = readJsonOutput(interaction?.output_text)
    response.json(createSafePlan(plan, craftRequest))
  } catch (error) {
    console.error('CraftMate agent request failed:', error.message)
    response.status(502).json({ message: 'The AI agent could not create a materials plan. Please try again.' })
  }
})

app.listen(port, '0.0.0.0', () => {
  console.log('CraftMate AI server listening on port ' + port)
})
