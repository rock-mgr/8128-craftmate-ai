import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link } from 'wouter'
import ImageTile from '../components/ImageTile.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { useCart } from '../state/CartStore.jsx'
import { useFlashMessage } from '../state/FlashMessageStore.jsx'

export default function CraftIdeasPage() {
  const [ideas, setIdeas] = useState([])
  const [products, setProducts] = useState([])
  const [selectedIdea, setSelectedIdea] = useState(null)
  const [selectedProductIds, setSelectedProductIds] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const { addToCart } = useCart()
  const { showMessage } = useFlashMessage()

  useEffect(() => {
    const loadCraftData = async () => {
      try {
        const [ideasResponse, productsResponse] = await Promise.all([
          axios.get('/data/craftIdeas.json'),
          axios.get('/data/products.json'),
        ])
        setIdeas(ideasResponse.data)
        setProducts(productsResponse.data)
      } catch (error) {
        setErrorMessage('Craft ideas could not be loaded. Please refresh the page.')
      } finally {
        setIsLoading(false)
      }
    }
    loadCraftData()
  }, [])

  const openIdea = idea => {
    setSelectedIdea(idea)
    setSelectedProductIds(idea.materials.map(material => material.productId))
  }

  const toggleProduct = productId => {
    setSelectedProductIds(currentIds => currentIds.includes(productId)
      ? currentIds.filter(id => id !== productId)
      : [...currentIds, productId])
  }

  const addSelectedMaterials = () => {
    if (!selectedIdea) return
    const materials = selectedIdea.materials.filter(item => selectedProductIds.includes(item.productId))
    materials.forEach(material => {
      const product = products.find(item => item.id === material.productId)
      if (product) addToCart(product, material.quantity)
    })
    if (materials.length) showMessage('Selected materials added to your cart.')
  }

  return <>
    <section className="hero-section container">
      <div className="hero-copy">
        <p className="eyebrow">MAKE SOMETHING LOVELY</p>
        <h1>Good ideas begin<br /><em>with your hands.</em></h1>
        <p className="hero-subtitle">Browse a small collection of handmade projects, or tell our AI craft planner what you have in mind.</p>
        <Link href="/planner" className="btn btn-dark btn-lg rounded-pill px-4">Plan a craft with AI <span aria-hidden="true">↗</span></Link>
      </div>
      <div className="hero-art-wrap">
        <ImageTile asset="/images/craft-ideas.png" position="top-left" alt="Handmade felt Christmas tree" className="hero-art" />
        <div className="hero-stamp">Made<br />by you</div>
      </div>
    </section>

    <section className="container ideas-section">
      <div className="section-heading">
        <div><p className="eyebrow">A LITTLE INSPIRATION</p><h2>Trending craft ideas</h2></div>
        <p>Choose a project to see the materials and start your order.</p>
      </div>
      {isLoading && <p className="muted-copy">Loading craft ideas…</p>}
      {errorMessage && <div className="alert alert-danger">{errorMessage}</div>}
      <div className="row g-4">
        {ideas.map(idea => <div className="col-md-6 col-xl-3" key={idea.id}>
          <button type="button" className={'idea-card ' + (selectedIdea?.id === idea.id ? 'idea-card-active' : '')} onClick={() => openIdea(idea)}>
            <ImageTile asset="/images/craft-ideas.png" position={idea.imagePosition} alt={idea.title} className="idea-photo" />
            <span className="idea-card-copy">
              <span className="idea-category">{idea.category}</span>
              <span className="idea-title">{idea.title}</span>
              <span className="idea-description">{idea.description}</span>
              <span className="idea-meta">{idea.difficulty} <span>·</span> {idea.time}</span>
            </span>
          </button>
        </div>)}
      </div>
    </section>

    {selectedIdea && <section className="container materials-section" aria-live="polite">
      <div className="materials-panel">
        <div className="materials-heading">
          <div><p className="eyebrow">YOUR PROJECT</p><h2>{selectedIdea.title}</h2><p>{selectedIdea.description}</p></div>
          <button type="button" className="btn-close" aria-label="Close materials" onClick={() => setSelectedIdea(null)} />
        </div>
        <div className="row g-3">
          {selectedIdea.materials.map(material => {
            const product = products.find(item => item.id === material.productId)
            if (!product) return null
            return <div className="col-md-6 col-lg-4" key={product.id}>
              <ProductCard product={product} quantity={material.quantity} checked={selectedProductIds.includes(product.id)} onCheck={() => toggleProduct(product.id)} />
            </div>
          })}
        </div>
        <button type="button" className="btn btn-dark rounded-pill px-4 mt-4" onClick={addSelectedMaterials}>Add selected materials to cart</button>
      </div>
    </section>}
  </>
}
