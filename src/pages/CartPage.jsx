import { useState } from 'react'
import { useLocation } from 'wouter'
import { useCart } from '../state/CartStore.jsx'
import { useOrders } from '../state/OrdersStore.jsx'
import { useFlashMessage } from '../state/FlashMessageStore.jsx'
import ImageTile from '../components/ImageTile.jsx'

export default function CartPage() {
  const { cart, modifyQuantity, removeFromCart, clearCart, getCartTotal } = useCart()
  const { createOrder } = useOrders()
  const { showMessage } = useFlashMessage()
  const [, setLocation] = useLocation()
  const [customerName, setCustomerName] = useState('')
  const [orderNotes, setOrderNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const placeOrder = async event => {
    event.preventDefault()
    if (!cart.length) return
    setIsSubmitting(true)
    setErrorMessage('')
    try {
      await createOrder({ customerName, notes: orderNotes, items: cart })
      clearCart()
      showMessage('Your craft materials request has been placed.')
      setLocation('/orders')
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'The order request could not be saved. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return <div className="container content-page">
    <p className="eyebrow">MATERIALS CART</p>
    <h1>Review your <em>materials.</em></h1>
    {cart.length === 0 ? <div className="empty-state"><h2>Your cart is empty</h2><p>Choose a craft idea or ask the AI planner to build a materials list.</p><a href="/" className="btn btn-dark rounded-pill px-4">Browse craft ideas</a></div> : <div className="cart-layout">
      <section className="cart-items">
        {cart.map(item => <article className="cart-line" key={item.product_id}>
          <ImageTile asset="/images/craft-materials.png" position={item.imagePosition} alt={item.name} className="cart-thumb" />
          <div className="cart-line-copy"><h3>{item.name}</h3><p>{item.description}</p>{item.catalogueStatus === 'new' && <p className="form-hint">New AI suggestion · estimated price · will be added to the catalogue with this request</p>}<div className="quantity-control">
            <button type="button" onClick={() => modifyQuantity(item.product_id, item.quantity - 1)} disabled={item.quantity <= 1} aria-label={'Decrease ' + item.name}>−</button>
            <span>{item.quantity}</span>
            <button type="button" onClick={() => modifyQuantity(item.product_id, item.quantity + 1)} aria-label={'Increase ' + item.name}>+</button>
            <button type="button" className="remove-link" onClick={() => removeFromCart(item.product_id)}>Remove</button>
          </div></div>
          <strong>{item.catalogueStatus === 'new' ? 'Est. ' : ''}${(item.price * item.quantity).toFixed(2)}</strong>
        </article>)}
        <div className="cart-total"><span>Estimated materials total</span><strong>${getCartTotal().toFixed(2)}</strong></div>
        <p className="form-hint">This is an order request for sourcing materials. No payment or stock reservation is made.</p>
      </section>
      <form className="order-form-card" onSubmit={placeOrder}>
        <h2>Place a materials request</h2>
        {errorMessage && <div className="alert alert-warning" role="alert">{errorMessage}</div>}
        <label htmlFor="customerName" className="form-label">Name</label>
        <input id="customerName" className="form-control" required maxLength="80" value={customerName} onChange={event => setCustomerName(event.target.value)} />
        <label htmlFor="orderNotes" className="form-label mt-3">Project notes</label>
        <textarea id="orderNotes" className="form-control" rows="4" value={orderNotes} onChange={event => setOrderNotes(event.target.value)} placeholder="Optional colours, sizes, or other details" />
        <button className="btn btn-dark rounded-pill w-100 mt-4" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Submitting…' : 'Submit order request'}</button>
      </form>
    </div>}
  </div>
}
