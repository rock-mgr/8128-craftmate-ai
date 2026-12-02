import 'dotenv/config'
import express from 'express'
import { GoogleGenAI } from '@google/genai'
import { createOrder, deleteOrder, getAllOrders, updateOrder } from './backend/orderServices.js'
import { getAllProducts } from './backend/productServices.js'

const app = express()
const port = process.env.PORT || 3001

app.use(express.json({ limit: '10kb' }))

const allowedColors = ['Red', 'Blue', 'Green', 'Yellow', 'Pink', 'Purple', 'Pastel', 'Natural']
const allowedOccasions = ['Anniversary', 'New Year', 'Christmas', 'Religious celebration']
const allowedThemes = ['Sports', 'Music', 'Film & entertainment', 'Nature', 'Home décor']

const ignoredMatchWords = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'small', 'make', 'want', 'like', 'from', 'into', 'some', 'have', 'craft', 'material', 'materials', 'set', 'pack'])

function matchingWords(value) {
  return String(value || '').toLowerCase().split(/[^a-z0-9]+/)
    .filter(word => word.length > 2 && !ignoredMatchWords.has(word))
}

function findCatalogMatch(material, products) {
  const requestedWords = new Set(matchingWords([material.name, ...(material.tags || [])].join(' ')))
  if (!requestedWords.size) return null
  const rankedProducts = products.map(product => {
    const productWords = new Set(matchingWords([product.name, ...(product.tags || [])].join(' ')))
    const sharedWords = [...requestedWords].filter(word => productWords.has(word))
    const exactName = String(material.name || '').trim().toLowerCase() === product.name.trim().toLowerCase()
    return { product, score: sharedWords.length, exactName }
  }).sort((a, b) => Number(b.exactName) - Number(a.exactName) || b.score - a.score)
  const best = rankedProducts[0]
  return best && (best.exactName || best.score >= 2) ? best.product : null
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

function createPlanForDisplay(plan, products) {
  const seenNames = new Set()
  const seenProductIds = new Set()
  const materials = (Array.isArray(plan.materials) ? plan.materials : []).slice(0, 10).flatMap((item, index) => {
    if (!item || typeof item !== 'object') return []
    const name = String(item.name || '').trim().slice(0, 160)
    const normalizedName = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if (!name || seenNames.has(normalizedName)) return []
    seenNames.add(normalizedName)
    const product = findCatalogMatch(item, products)
    const quantity = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)))
    const tags = Array.isArray(item.tags) ? item.tags.map(tag => String(tag).trim().slice(0, 40)).filter(Boolean).slice(0, 8) : []
    const reason = String(item.reason || 'Suggested for this project.').slice(0, 300)
    if (product) {
      if (seenProductIds.has(product.id)) return []
      seenProductIds.add(product.id)
      return [{ ...product, quantity, reason, catalogueStatus: 'existing' }]
    }
    const estimatedPrice = Number(item.estimated_price)
    return [{
      id: `suggested-${index}-${normalizedName.replace(/\s+/g, '-')}`,
      name,
      description: String(item.description || 'AI-suggested material for this project.').slice(0, 1000),
      price: Number.isFinite(estimatedPrice) && estimatedPrice >= 0.01 && estimatedPrice <= 500 ? Math.round(estimatedPrice * 100) / 100 : 1,
      imagePosition: 'center',
      tags,
      quantity,
      reason,
      catalogueStatus: 'new',
    }]
  })
  return {
    title: String(plan.title || 'Your craft idea'),
    description: String(plan.description || 'A handmade project planned from your request.'),
    steps: Array.isArray(plan.steps) ? plan.steps.slice(0, 5).map(String) : [],
    materials,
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
  if (!craftIdea && !color && !occasion && !theme) {
    return response.status(400).json({ message: 'Describe your craft idea or choose at least one option.' })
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
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
    const prompt = [
      'You are CraftMate, a practical craft-planning assistant.',
      'The customer request is: ' + craftRequest,
      'Use your broad craft knowledge to interpret the request and invent a relevant craft project. The existing shop catalogue is small; do not limit ideas or materials to it, and do not default to Christmas or greeting cards unless the request points there.',
      'Combine the free-text idea with whichever optional selections are provided. Any selection can be blank. If the request is unusual or underspecified, make a reasonable creative interpretation and explain it in the description.',
      'When the request is only a colour, occasion, or theme, treat that selection as the main direction and choose a familiar, accessible craft idea that clearly fits it. Do not turn a simple colour request into a narrow specialist technique unless the user asks for that technique.',
      color ? `The selected colour is ${color}. Make it the dominant visual colour of the finished project and its decorative materials. Use clear, white, natural, or neutral supporting materials when useful; avoid prominent materials in unrelated colours unless they are necessary and explain why.` : '',
      'Generate a useful bill of materials from general craft knowledge. Include real individual materials and tools that fit the project, rather than only pre-bundled kits. Include enough variety for a complete beginner project, up to 10 distinct items. Do not add unrelated filler.',
      'For each material include a short name, a practical description, a positive whole-number quantity, an approximate unit price in SGD, useful tags, and a short reason it is needed. Prices are rough planning estimates, not live shop quotes.',
      'There is no on-hand stock and no payment. Materials are sourced after a reservation request.',
      'Return exactly one valid JSON object with double-quoted property names and no Markdown, comments, or trailing commas. Use this shape: {"title":"...","description":"...","steps":["..."],"materials":[{"name":"...","description":"...","quantity":1,"estimated_price":2.5,"tags":["..."],"reason":"..."}]}.',
      'Return 4 to 10 materials where appropriate. Keep steps practical and beginner-friendly. Do not claim that a suggested material is already in the shop catalogue.',
    ].join('\n')
    const interaction = await ai.interactions.create({
      model,
      store: false,
      input: [{ type: 'user_input', content: [{ type: 'text', text: prompt }] }],
    })
    const plan = readJsonOutput(interaction?.output_text)
    const products = await getAllProducts()
    response.json(createPlanForDisplay(plan, products))
  } catch (error) {
    console.error('CraftMate agent request failed:', error.message)
    response.status(502).json({ message: 'The AI agent could not create a materials plan. Please try again.' })
  }
})

app.listen(port, '0.0.0.0', () => {
  console.log('CraftMate API server listening on port ' + port)
})
