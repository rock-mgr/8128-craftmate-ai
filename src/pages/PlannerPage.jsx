import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { Link } from 'wouter'
import ProductCard from '../components/ProductCard.jsx'
import { useCart } from '../state/CartStore.jsx'
import { useFlashMessage } from '../state/FlashMessageStore.jsx'

export default function PlannerPage() {
  const recommendationRef = useRef(null)
  const [idea, setIdea] = useState('')
  const [color, setColor] = useState('')
  const [occasion, setOccasion] = useState('')
  const [theme, setTheme] = useState('')
  const [recommendation, setRecommendation] = useState(null)
  const [selectedProductIds, setSelectedProductIds] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const { addToCart } = useCart()
  const { showMessage } = useFlashMessage()

  useEffect(() => {
    if (recommendation) {
      recommendationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [recommendation])

  const clearPreviousResponse = () => {
    setRecommendation(null)
    setSelectedProductIds([])
    setErrorMessage('')
  }

  const handleSubmit = async event => {
    event.preventDefault()
    setIsLoading(true)
    setErrorMessage('')
    setRecommendation(null)
    try {
      const response = await axios.post('/api/agent/recommend', { idea, color, occasion, theme })
      setRecommendation(response.data)
      setSelectedProductIds(response.data.materials.map(item => item.id))
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'The AI planner could not respond. Check that the Express server, database, and API key are set up.')
    } finally {
      setIsLoading(false)
    }
  }

  const toggleProduct = productId => {
    setSelectedProductIds(currentIds => currentIds.includes(productId)
      ? currentIds.filter(id => id !== productId)
      : [...currentIds, productId])
  }

  const addSelectedMaterials = () => {
    const selected = recommendation.materials.filter(item => selectedProductIds.includes(item.id))
    selected.forEach(item => addToCart(item, item.quantity))
    if (selected.length) showMessage('AI-selected materials added to your cart.')
  }

  return <div className="container content-page">
    <p className="eyebrow">AI CRAFT PLANNER</p>
    <div className="planner-layout">
      <section className="planner-intro">
        <h1>What would you<br /><em>like to make?</em></h1>
        <p>Describe what you want to make, or use any of the guided choices. Gemini uses broad craft knowledge to suggest a project and materials, then checks which materials are already in our catalogue.</p>
        <Link href="/" className="text-link">Browse trending ideas instead →</Link>
      </section>
      <section className="planner-form-card" aria-busy={isLoading}>
        <form onSubmit={handleSubmit}>
          <label htmlFor="craftIdea" className="form-label">Describe your craft idea</label>
          <textarea id="craftIdea" className="form-control" rows="4" value={idea} onChange={event => { setIdea(event.target.value); clearPreviousResponse() }} placeholder="For example, a small Christmas tree for my desk" maxLength="500" />
          <div className="form-hint mt-2">Type an idea, choose any of the options below, or combine them. Enter an idea or choose at least one option.</div>
          <label htmlFor="craftColor" className="form-label mt-3">Choose a colour (optional)</label>
          <select id="craftColor" className="form-select" value={color} onChange={event => { setColor(event.target.value); clearPreviousResponse() }}>
            <option value="">Choose a colour</option>
            {['Red', 'Blue', 'Green', 'Yellow', 'Pink', 'Purple', 'Pastel', 'Natural'].map(option => <option key={option} value={option}>{option}</option>)}
          </select>
          <label htmlFor="craftOccasion" className="form-label mt-3">Choose an occasion (optional)</label>
          <select id="craftOccasion" className="form-select" value={occasion} onChange={event => { setOccasion(event.target.value); clearPreviousResponse() }}>
            <option value="">Choose an occasion</option>
            {['Anniversary', 'New Year', 'Christmas', 'Religious celebration'].map(option => <option key={option} value={option}>{option}</option>)}
          </select>
          <label htmlFor="craftTheme" className="form-label mt-3">Choose a theme or interest (optional)</label>
          <select id="craftTheme" className="form-select" value={theme} onChange={event => { setTheme(event.target.value); clearPreviousResponse() }}>
            <option value="">Choose a theme or interest</option>
            {['Sports', 'Music', 'Film & entertainment', 'Nature', 'Home décor'].map(option => <option key={option} value={option}>{option}</option>)}
          </select>
          <button className="btn btn-dark rounded-pill px-4 mt-3" type="submit" disabled={isLoading || (!idea.trim() && !color && !occasion && !theme)}>{isLoading ? 'Planning your craft…' : 'Ask the AI craft planner'}</button>
        </form>
        {isLoading && <div className="planner-loading mt-3" role="status" aria-live="polite">
          <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
          <span>Gemini is developing your craft idea and materials list…</span>
        </div>}
        {errorMessage && <div className="alert alert-warning mt-4 mb-0" role="alert">{errorMessage}</div>}
      </section>
    </div>

    {recommendation && <section ref={recommendationRef} className="recommendation-panel mt-5" aria-live="polite">
      <p className="eyebrow">YOUR PLAN IS READY</p>
      <h2>{recommendation.title}</h2>
      <p className="recommendation-summary">{recommendation.description}</p>
      {recommendation.steps?.length > 0 && <div className="steps-box"><h3>Suggested steps</h3><ol>{recommendation.steps.map((step, index) => <li key={index}>{step}</li>)}</ol></div>}
      <h3 className="mt-4">Recommended materials</h3>
      <p className="form-hint">Existing catalogue items use their listed price. New suggestions show an estimated price and are added to the catalogue when you submit a materials request.</p>
      <div className="row g-3 mt-1">
        {recommendation.materials.map(item => <div className="col-md-6 col-lg-4" key={item.id}>
          <ProductCard product={item} quantity={item.quantity} checked={selectedProductIds.includes(item.id)} onCheck={() => toggleProduct(item.id)} reason={item.reason} />
        </div>)}
      </div>
      {recommendation.materials.length > 0
        ? <button type="button" className="btn btn-dark rounded-pill px-4 mt-3" onClick={addSelectedMaterials}>Add selected materials to cart</button>
        : <p className="muted-copy">Gemini did not suggest materials for this request. Try adding a little more detail and ask again.</p>}
    </section>}
  </div>
}
