import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { Link } from 'wouter'
import ImageTile from '../components/ImageTile.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { useCart } from '../state/CartStore.jsx'
import { useFlashMessage } from '../state/FlashMessageStore.jsx'
import ProductImage from '../components/ProductImage.jsx'

export default function CraftIdeasPage() {
  const [ideas, setIdeas] = useState([])
  const [products, setProducts] = useState([])
  const [selectedIdea, setSelectedIdea] = useState(null)
  const [selectedOccasion, setSelectedOccasion] = useState('All')
  const [selectedProductIds, setSelectedProductIds] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const selectedIdeaButtonRef = useRef(null)
  const materialsDialogRef = useRef(null)
  const { addToCart } = useCart()
  const { showMessage } = useFlashMessage()
  const occasions = ['All', ...new Set(ideas.map(idea => idea.occasion).filter(Boolean))]
  const visibleIdeas = selectedOccasion === 'All'
    ? ideas
    : ideas.filter(idea => idea.occasion === selectedOccasion)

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

  useEffect(() => {
    if (!selectedIdea) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    materialsDialogRef.current?.focus()

    const handleDialogKeys = event => {
      if (event.key === 'Escape') {
        setSelectedIdea(null)
        return
      }
      if (event.key !== 'Tab') return

      const focusableElements = materialsDialogRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
      if (!focusableElements?.length) return
      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault()
        firstElement.focus()
      }
    }
    window.addEventListener('keydown', handleDialogKeys)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleDialogKeys)
      requestAnimationFrame(() => selectedIdeaButtonRef.current?.focus({ preventScroll: true }))
    }
  }, [selectedIdea])

  const openIdea = (idea, event) => {
    selectedIdeaButtonRef.current = event.currentTarget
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
        <ImageTile asset="/images/craft-ideas-christmas1.jpg" position="top-left" alt="Handmade felt Christmas tree" className="hero-art" />
        <div className="hero-stamp">Made<br />by you</div>
      </div>
    </section>

    <section className="container ideas-section">
      <div className="section-heading">
        <div><p className="eyebrow">A LITTLE INSPIRATION</p><h2>Trending craft ideas</h2></div>
        <p>Choose a project to see the matching craft kit, its photo, price and source details.</p>
      </div>
      <div className="occasion-filters" role="group" aria-label="Filter craft ideas by occasion">
        {occasions.map(occasion => <button
          key={occasion}
          type="button"
          className={'occasion-filter' + (selectedOccasion === occasion ? ' occasion-filter-active' : '')}
          aria-pressed={selectedOccasion === occasion}
          onClick={() => setSelectedOccasion(occasion)}
        >{occasion}</button>)}
      </div>
      {isLoading && <p className="muted-copy">Loading craft ideas…</p>}
      {errorMessage && <div className="alert alert-danger">{errorMessage}</div>}
      <div className="row g-4">
        {visibleIdeas.map(idea => <div className="col-md-6 col-xl-3" key={idea.id}>
          <button
            type="button"
            className={'idea-card ' + (selectedIdea?.id === idea.id ? 'idea-card-active' : '')}
            onClick={event => openIdea(idea, event)}
            aria-haspopup="dialog"
            aria-expanded={selectedIdea?.id === idea.id}
            aria-controls={selectedIdea?.id === idea.id ? 'craft-idea-materials-dialog' : undefined}
          >
            <ProductImage
              product={{ ...idea, name: idea.title }}
              className="idea-photo"
              fallbackImage={idea.imageAsset || "/images/craft-ideas-christmas1.jpg"}
              fallbackPosition={idea.imagePosition}
            />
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

    {selectedIdea && <div
      className="materials-modal-backdrop"
      onClick={event => {
        if (event.target === event.currentTarget) setSelectedIdea(null)
      }}
    >
      <section
        className="materials-modal"
        id="craft-idea-materials-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="craft-idea-materials-title"
        aria-describedby="craft-idea-materials-description"
        tabIndex={-1}
        ref={materialsDialogRef}
      >
        <div className="materials-modal-topbar">
          <button type="button" className="btn-close" aria-label="Close project details" onClick={() => setSelectedIdea(null)} />
        </div>
        <div className="materials-modal-content">
        <div className="materials-heading">
          <div><p className="eyebrow">PROJECT INSPIRATION</p><h2 id="craft-idea-materials-title">{selectedIdea.title}</h2><p id="craft-idea-materials-description">{selectedIdea.description}</p><p className="catalogue-note">The linked kit is the product shown for this project. Check its source listing for current contents, size and availability.</p></div>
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
      </section>
    </div>}
  </>
}
