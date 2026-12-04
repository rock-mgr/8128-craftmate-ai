import 'dotenv/config'
import express from 'express'
import { GoogleGenAI } from '@google/genai'
import { getAllProducts } from './backend/productServices.js'
import { createOrder, deleteOrder, getAllOrders, updateOrder } from './backend/orderServices.js'

const app = express()
const port = process.env.PORT || 3001

app.use(express.json({ limit: '100kb' }))
app.use((error, request, response, next) => {
  if (error?.type === 'entity.too.large') {
    return response.status(413).json({ message: 'The request is too large. Reduce the number of materials or shorten the project notes.' })
  }
  if (error instanceof SyntaxError && error.status === 400 && Object.hasOwn(error, 'body')) {
    return response.status(400).json({ message: 'The request body is invalid JSON. Please try again.' })
  }
  next(error)
})

const allowedColors = ['Red', 'Blue', 'Green', 'Yellow', 'Pink', 'Purple', 'Pastel', 'Natural']
const allowedOccasions = ['Anniversary', 'New Year', 'Christmas', 'Religious celebration']
const allowedThemes = ['Sports', 'Music', 'Film & entertainment', 'Nature', 'Home décor']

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

function createCataloguePlan(plan, catalogue) {
  const seenIds = new Set()
  const materials = []
  const candidates = Array.isArray(plan.materials) ? plan.materials.slice(0, 10) : []

  for (const item of candidates) {
    const productId = Number(item?.productId)
    const product = catalogue.find(entry => entry.id === productId)
    if (!product || seenIds.has(productId)) continue
    seenIds.add(productId)
    materials.push({
      ...product,
      quantity: Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1))),
      reason: String(item.reason || 'Recommended for this craft.').slice(0, 300),
    })
  }

  return {
    title: String(plan.title || 'Your craft idea').slice(0, 160),
    description: String(plan.description || 'A craft plan based on your request.').slice(0, 1000),
    steps: Array.isArray(plan.steps) ? plan.steps.slice(0, 5).map(step => String(step).slice(0, 300)) : [],
    materials,
    message: materials.length ? '' : 'No matching materials were found in the catalogue. Try changing the craft idea or filters.',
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

app.post('/api/chat', async (request, response) => {
  const message = typeof request.body?.message === 'string' ? request.body.message.trim() : ''
  const sessionId = typeof request.body?.sessionId === 'string' ? request.body.sessionId : ''
  if (!message || message.length > 500) {
    return response.status(400).json({ message: 'Enter a message of 1 to 500 characters.' })
  }
  if (!/^[\w-]{1,100}$/.test(sessionId)) {
    return response.status(400).json({ message: 'The chat session is invalid. Refresh the page and try again.' })
  }
  if (!process.env.N8N_CHAT_WEBHOOK_URL) {
    return response.status(503).json({ message: 'The CraftMate chat webhook is not configured yet.' })
  }

  let webhookUrl
  try {
    webhookUrl = new URL(process.env.N8N_CHAT_WEBHOOK_URL)
    if (!['http:', 'https:'].includes(webhookUrl.protocol)) throw new Error('Unsupported webhook protocol')
  } catch {
    return response.status(503).json({ message: 'The CraftMate chat webhook URL is invalid. Check the server environment.' })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 45000)
  try {
    const webhookResponse = await fetch(webhookUrl, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ chatInput: message, sessionId }),
    })
    const responseText = await webhookResponse.text()
    if (!webhookResponse.ok) throw new Error(`n8n returned HTTP ${webhookResponse.status}`)

    let payload = responseText
    try { payload = JSON.parse(responseText) } catch { /* Allow a plain-text webhook response. */ }
    if (Array.isArray(payload)) payload = payload[0] || {}
    const reply = typeof payload === 'string'
      ? payload
      : payload?.reply || payload?.output || payload?.text || payload?.response
    if (typeof reply !== 'string' || !reply.trim()) throw new Error('n8n returned no reply text')
    response.json({ reply: reply.trim().slice(0, 4000) })
  } catch (error) {
    console.error('CraftMate n8n chat request failed:', error.message)
    response.status(502).json({ message: 'The CraftMate chat service could not respond. Check the n8n workflow and try again.' })
  } finally {
    clearTimeout(timeout)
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

  let catalogue
  try {
    catalogue = await getAllProducts()
  } catch (error) {
    handleRouteError(response, error, 'The materials catalogue could not be loaded. Check the database connection.')
    return
  }
  if (!catalogue.length) {
    return response.json({
      title: 'Your craft idea',
      description: 'The catalogue does not contain any materials yet.',
      steps: [],
      materials: [],
      message: 'No materials are available in the catalogue yet.',
    })
  }

  const requestDetails = []
  if (craftIdea) requestDetails.push(`Customer's idea: ${craftIdea}`)
  if (color) requestDetails.push(`Colour: ${color}`)
  if (occasion) requestDetails.push(`Occasion: ${occasion}`)
  if (theme) requestDetails.push(`Theme: ${theme}`)
  const craftRequest = requestDetails.join('. ')
  const catalogueForPrompt = catalogue.map(product => ({
    id: product.id,
    name: product.name,
    description: product.description,
    sizeDetails: product.sizeDetails,
    tags: product.tags,
    price: product.price,
    currency: product.currency,
  }))

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
    const prompt = [
      'You are CraftMate, helping a customer plan a handmade project using the supplied product catalogue.',
      'Customer brief: ' + craftRequest,
      'Use only products from the catalogue JSON below. Never create a product, product ID, price, or other product detail that is not present in the catalogue.',
      'Choose only materials that are useful for making the requested craft. Follow the selected colour, occasion, and theme where the catalogue supports them. If no products fit, return an empty materials array.',
      'Return one valid JSON object only with this shape: {"title":"...","description":"...","steps":["..."],"materials":[{"productId":1,"quantity":1,"reason":"Why this catalogue material is useful"}]}.',
      'Use each product ID at most once, return up to 8 materials, and choose quantities from 1 to 20.',
      'Product catalogue JSON: ' + JSON.stringify(catalogueForPrompt),
    ].join('\n')
    const interaction = await ai.interactions.create({
      model,
      store: false,
      input: [{ type: 'user_input', content: [{ type: 'text', text: prompt }] }],
    })
    const plan = readJsonOutput(interaction?.output_text)
    response.json(createCataloguePlan(plan, catalogue))
  } catch (error) {
    console.error('CraftMate agent request failed:', error.message)
    response.status(502).json({ message: 'The AI agent could not create a materials plan. Please try again.' })
  }
})

app.listen(port, '0.0.0.0', () => {
  console.log('CraftMate API server listening on port ' + port)
})
