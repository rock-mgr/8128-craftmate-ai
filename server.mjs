import 'dotenv/config'
import express from 'express'
import { GoogleGenAI } from '@google/genai'
import { createOrder, deleteOrder, getAllOrders, updateOrder } from './backend/orderServices.js'
import { getAllProducts } from './backend/productServices.js'

const app = express()
const port = process.env.PORT || 3001

app.use(express.json({ limit: '10kb' }))

const catalogSearchTool = {
  type: 'function',
  name: 'search_craft_catalog',
  description: 'Search the approved craft materials catalogue stored in the database. Use this tool before recommending items.',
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

const allowedColors = ['Red', 'Blue', 'Green', 'Yellow', 'Pink', 'Purple', 'Pastel', 'Natural']
const allowedOccasions = ['Anniversary', 'New Year', 'Christmas', 'Religious celebration']
const allowedThemes = ['Sports', 'Music', 'Film & entertainment', 'Nature', 'Home décor']

function searchCraftCatalog(argumentsObject = {}, products) {
  const keywords = Array.isArray(argumentsObject.keywords)
    ? argumentsObject.keywords.map(value => String(value).toLowerCase()).filter(Boolean)
    : []
  const matches = products.filter(product => {
    const searchableText = [product.name, product.description, ...(product.tags || [])].join(' ').toLowerCase()
    return keywords.some(keyword => searchableText.includes(keyword))
  })
  return matches.length ? matches : products
}

function findRelatedProducts(text, products) {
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
  try {
    return JSON.parse(jsonText)
  } catch {
    // Models sometimes add a trailing comma even when asked for valid JSON.
    const correctedJsonText = jsonText.replace(/,\s*([}\]])/g, '$1')
    return JSON.parse(correctedJsonText)
  }
}

function createSafePlan(plan, craftRequest, products) {
  const materials = Array.isArray(plan.materials) ? plan.materials : []
  const approvedMaterials = materials.flatMap(item => {
    const product = products.find(entry => entry.id === Number(item.product_id))
    if (!product) return []
    const quantity = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)))
    return [{ ...product, quantity, reason: String(item.reason || 'Suggested for this project.') }]
  })
  const relatedProducts = findRelatedProducts([craftRequest, plan.title, plan.description].join(' '), products)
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

function handleRouteError(response, error, fallbackMessage) {
  const statusCode = error.statusCode || 500
  if (statusCode >= 500) console.error(fallbackMessage, error.message)
  response.status(statusCode).json({
    message: statusCode < 500 ? error.message : fallbackMessage,
  })
}

app.get('/api/products', async (request, response) => {
  try {
    response.json(await getAllProducts())
  } catch (error) {
    handleRouteError(response, error, 'The materials catalogue could not be loaded. Check the database connection.')
  }
})

app.get('/api/orders', async (request, response) => {
  try {
    response.json(await getAllOrders())
  } catch (error) {
    handleRouteError(response, error, 'Order requests could not be loaded. Check the database connection.')
  }
})

app.post('/api/orders', async (request, response) => {
  try {
    const order = await createOrder(request.body || {})
    response.status(201).json(order)
  } catch (error) {
    handleRouteError(response, error, 'The order request could not be saved. Check the database connection.')
  }
})

app.put('/api/orders/:id', async (request, response) => {
  try {
    const order = await updateOrder(request.params.id, request.body || {})
    if (!order) return response.status(404).json({ message: 'Order request not found.' })
    response.json(order)
  } catch (error) {
    handleRouteError(response, error, 'The order request could not be updated. Check the database connection.')
  }
})

app.delete('/api/orders/:id', async (request, response) => {
  try {
    const wasDeleted = await deleteOrder(request.params.id)
    if (!wasDeleted) return response.status(404).json({ message: 'Order request not found.' })
    response.json({ message: 'Order request deleted.' })
  } catch (error) {
    handleRouteError(response, error, 'The order request could not be deleted. Check the database connection.')
  }
})

app.post('/api/agent/recommend', async (request, response) => {
  const { idea, color, occasion, theme } = request.body || {}
  const craftIdea = typeof idea === 'string' ? idea.trim() : ''
  if (craftIdea.length > 500) {
    return response.status(400).json({ message: 'Keep your craft idea under 500 characters.' })
  }
  if ((color && !allowedColors.includes(color)) || (occasion && !allowedOccasions.includes(occasion)) || (theme && !allowedThemes.includes(theme))) {
    return response.status(400).json({ message: 'Choose from the available colour, occasion, and theme options.' })
  }
  if (!craftIdea && !(color && occasion && theme)) {
    return response.status(400).json({ message: 'Describe your craft idea or choose a colour, occasion, and theme.' })
  }
  if (!process.env.GEMINI_API_KEY) {
    return response.status(503).json({ message: 'Add your Gemini API key to the .env file, then restart the AI server.' })
  }

  const requestDetails = []
  if (craftIdea) requestDetails.push(`Customer's idea: ${craftIdea}`)
  if (color) requestDetails.push(`Colour: ${color}`)
  if (occasion) requestDetails.push(`Occasion: ${occasion}`)
  if (theme) requestDetails.push(`Theme: ${theme}`)
  const craftRequest = requestDetails.join('. ')

  try {
    const products = await getAllProducts()
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
    const prompt = [
      'You are CraftMate, a practical craft-planning assistant.',
      'The customer request is: ' + craftRequest,
      'Use the search_craft_catalog function before choosing materials. Recommend only product IDs returned by that function; do not invent catalogue items.',
      'There is no on-hand stock. The shop sources materials after an order request, so do not discuss stock availability.',
      'Return exactly one valid JSON object with double-quoted property names and string values. Do not include Markdown, comments, or trailing commas. Use this shape: {"title":"...","description":"...","steps":["..."],"materials":[{"product_id":1,"quantity":1,"reason":"..."}]}.',
      'Suggest 2 to 5 distinct useful catalogue products when the catalogue supports the request. Include materials needed to decorate and assemble the project, not just its main base. Quantities must be positive whole numbers. Keep the project suitable for a beginner.',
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
          const catalogResults = searchCraftCatalog(step.arguments, products)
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
    response.json(createSafePlan(plan, craftRequest, products))
  } catch (error) {
    console.error('CraftMate agent request failed:', error.message)
    response.status(502).json({ message: 'The AI agent could not create a materials plan. Please try again.' })
  }
})

app.listen(port, '0.0.0.0', () => {
  console.log('CraftMate API server listening on port ' + port)
})
