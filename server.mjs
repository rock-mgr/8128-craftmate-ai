import 'dotenv/config'
import express from 'express'
import { isIP } from 'node:net'
import { GoogleGenAI } from '@google/genai'
import { createOrder, deleteOrder, getAllOrders, updateOrder } from './backend/orderServices.js'

const app = express()
const port = process.env.PORT || 3001

app.use(express.json({ limit: '10kb' }))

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

function getCitedUrls(interaction) {
  const urls = new Set()
  for (const step of interaction?.steps || []) {
    if (step.type !== 'model_output') continue
    for (const block of step.content || []) {
      for (const annotation of block.annotations || []) {
        if (annotation.type === 'url_citation' && annotation.url) urls.add(annotation.url)
      }
    }
  }
  return urls
}

function isSafeProductUrl(value) {
  try {
    const url = new URL(value)
    const hostname = url.hostname.replace(/^\[|\]$/g, '')
    return url.protocol === 'https:' && !url.username && !url.password &&
      !hostname.includes('localhost') && !hostname.endsWith('.local') && isIP(hostname) === 0
  } catch {
    return false
  }
}

function flattenJsonLd(value, results = []) {
  if (Array.isArray(value)) value.forEach(item => flattenJsonLd(item, results))
  else if (value && typeof value === 'object') {
    results.push(value)
    if (value['@graph']) flattenJsonLd(value['@graph'], results)
    if (value.mainEntity) flattenJsonLd(value.mainEntity, results)
  }
  return results
}

function getProductDetails(html, pageUrl) {
  const scripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
  let products = []
  for (const script of scripts) {
    try {
      products = products.concat(flattenJsonLd(JSON.parse(script[1])))
    } catch {
      // Ignore malformed JSON-LD and inspect other product blocks.
    }
  }
  const product = products.find(value => {
    const types = Array.isArray(value['@type']) ? value['@type'] : [value['@type']]
    return types.some(type => String(type).toLowerCase() === 'product')
  })
  if (!product) return null

  const offers = Array.isArray(product.offers) ? product.offers : [product.offers || {}]
  const offer = offers.find(value => String(value.priceCurrency || '').toUpperCase() === 'SGD' && Number(value.price) > 0) || offers[0]
  const imageValue = Array.isArray(product.image) ? product.image[0] : product.image
  const imageUrl = typeof imageValue === 'string' ? imageValue : imageValue?.url || imageValue?.contentUrl || ''
  const properties = Array.isArray(product.additionalProperty) ? product.additionalProperty : []
  const sizeProperty = properties.find(value => /size|dimension|quantity|volume|weight|pack/i.test(String(value.name || '')))
  const sizeValue = sizeProperty?.value?.value ?? sizeProperty?.value?.name ?? sizeProperty?.value
  const size = String(product.size || sizeValue || '').trim()
  const price = Number(offer.price ?? product.price)
  const currency = String(offer.priceCurrency || product.priceCurrency || '').toUpperCase()
  const name = String(product.name || '').trim()
  const description = String(product.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  let absoluteImage = ''
  try {
    if (imageUrl) absoluteImage = new URL(imageUrl, pageUrl).toString()
  } catch {
    return null
  }
  if (!name || !description || !size || !absoluteImage || !Number.isFinite(price) || price <= 0 || currency !== 'SGD' || !isSafeProductUrl(absoluteImage)) return null

  const seller = typeof offer.seller === 'string' ? offer.seller : offer.seller?.name
  return {
    name: name.slice(0, 160),
    description: description.slice(0, 1000),
    sizeDetails: size.slice(0, 200),
    price: Math.round(price * 100) / 100,
    currency,
    imageUrl: absoluteImage,
    productUrl: pageUrl,
    sourceName: String(seller || new URL(pageUrl).hostname).slice(0, 160),
    availability: String(offer.availability || '').split('/').pop().slice(0, 120),
  }
}

async function readProductPage(url) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 6000)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'CraftMate/1.0 product detail lookup' },
    })
    if (!response.ok) return null
    const html = await response.text()
    if (html.length > 2_000_000) return null
    const finalUrl = response.url
    if (!isSafeProductUrl(finalUrl)) return null
    return getProductDetails(html, finalUrl)
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

async function createSourcedPlan(plan, citedUrls) {
  const materials = []
  const seenUrls = new Set()
  const candidates = Array.isArray(plan.materials) ? plan.materials.slice(0, 10) : []
  for (const item of candidates) {
    if (!item || typeof item !== 'object') continue
    const productUrl = String(item.product_url || '').trim()
    if (!citedUrls.has(productUrl) || !isSafeProductUrl(productUrl) || seenUrls.has(productUrl)) continue
    seenUrls.add(productUrl)
    const product = await readProductPage(productUrl)
    if (!product) continue
    const quantity = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)))
    materials.push({
      ...product,
      id: `sourced-${materials.length + 1}`,
      quantity,
      reason: String(item.reason || 'Recommended for this craft.').slice(0, 300),
      catalogueStatus: 'new',
      tags: Array.isArray(item.tags) ? item.tags.map(tag => String(tag).slice(0, 40)).slice(0, 8) : [],
    })
  }
  return {
    title: String(plan.title || 'Your craft idea'),
    description: String(plan.description || 'A craft plan based on your request.'),
    steps: Array.isArray(plan.steps) ? plan.steps.slice(0, 5).map(String) : [],
    materials,
    message: materials.length ? '' : 'No matching product listings with a photo, size, description, and SGD price were found. Try adjusting your request.',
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

  const requestDetails = []
  if (craftIdea) requestDetails.push(`Customer's idea: ${craftIdea}`)
  if (color) requestDetails.push(`Colour: ${color}`)
  if (occasion) requestDetails.push(`Occasion: ${occasion}`)
  if (theme) requestDetails.push(`Theme: ${theme}`)
  const craftRequest = requestDetails.join('. ')

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
    const prompt = [
      'You are CraftMate, helping a customer find real craft products for a finished project.',
      'Customer brief: ' + craftRequest,
      'Search the live web for specific product listing pages from Singapore sellers that match the customer brief and together can be used to make the requested finished item.',
      'The selected colour, occasion, theme, and any text are important relevance criteria. Keep suggested products visibly and practically relevant to all supplied criteria. Do not substitute a different colour or occasion.',
      'Create one short project title, a brief explanation, and practical steps based on products you actually found. Suggest up to 8 distinct products. Each product_url must be a real product detail page found by Google Search, not a category page, article, or invented URL.',
      'Do not invent product names, prices, sizes, descriptions, images, sellers, or URLs. The application will retrieve those details from each cited product page and will omit any page without a real photo, size/specification, description, and price in SGD.',
      'Return one valid JSON object only, with this shape: {"title":"...","description":"...","steps":["..."],"materials":[{"product_url":"https://...","quantity":1,"reason":"Why this real listing is useful","tags":["..." ]}]}.',
      'Use only product URLs supported by Google Search citations in your response. Return fewer products rather than filling the list with weak or unrelated matches.',
    ].join('\n')
    const interaction = await ai.interactions.create({
      model,
      store: false,
      input: [{ type: 'user_input', content: [{ type: 'text', text: prompt }] }],
      tools: [{ type: 'google_search' }],
    })
    const plan = readJsonOutput(interaction?.output_text)
    response.json(await createSourcedPlan(plan, getCitedUrls(interaction)))
  } catch (error) {
    console.error('CraftMate agent request failed:', error.message)
    response.status(502).json({ message: 'The AI agent could not create a materials plan. Please try again.' })
  }
})

app.listen(port, '0.0.0.0', () => {
  console.log('CraftMate API server listening on port ' + port)
})
