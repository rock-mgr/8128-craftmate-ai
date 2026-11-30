import { useEffect, useState } from 'react'
import axios from 'axios'
import { useOrders } from '../state/OrdersStore.jsx'
import { useFlashMessage } from '../state/FlashMessageStore.jsx'

export default function OrdersPage() {
  const { orders, updateOrder, deleteOrder } = useOrders()
  const { showMessage } = useFlashMessage()
  const [products, setProducts] = useState([])
  const [editingOrderId, setEditingOrderId] = useState(null)
  const [editValues, setEditValues] = useState({ customerName: '', notes: '', items: [] })
  const [newProductId, setNewProductId] = useState('')

  useEffect(() => {
    axios.get('/data/products.json')
      .then(response => setProducts(response.data))
      .catch(() => setProducts([]))
  }, [])

  const calculateTotal = items => items.reduce((total, item) => total + item.price * item.quantity, 0)

  const beginEdit = order => {
    setEditingOrderId(order.id)
    setEditValues({ customerName: order.customerName, notes: order.notes || '', items: order.items.map(item => ({ ...item })) })
    setNewProductId('')
  }

  const changeQuantity = (productId, amount) => {
    setEditValues(current => ({
      ...current,
      items: current.items
        .map(item => item.product_id === productId ? { ...item, quantity: item.quantity + amount } : item)
        .filter(item => item.quantity > 0),
    }))
  }

  const removeItem = productId => {
    setEditValues(current => ({ ...current, items: current.items.filter(item => item.product_id !== productId) }))
  }

  const addItem = () => {
    const product = products.find(item => item.id === Number(newProductId))
    if (!product) return

    setEditValues(current => {
      const existingItem = current.items.find(item => item.product_id === product.id)
      const items = existingItem
        ? current.items.map(item => item.product_id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current.items, { ...product, product_id: product.id, quantity: 1 }]
      return { ...current, items }
    })
    setNewProductId('')
  }

  const saveEdit = event => {
    event.preventDefault()
    if (editValues.items.length === 0) {
      showMessage('An order must contain at least one material.', 'secondary')
      return
    }
    updateOrder(editingOrderId, {
      customerName: editValues.customerName,
      notes: editValues.notes,
      items: editValues.items,
      total: calculateTotal(editValues.items),
    })
    setEditingOrderId(null)
    showMessage('Order details and materials updated.')
  }

  const handleDelete = orderId => {
    if (window.confirm('Delete this order request?')) {
      deleteOrder(orderId)
      showMessage('Order deleted.', 'secondary')
    }
  }

  return <div className="container content-page">
    <p className="eyebrow">ORDER DESK</p>
    <h1>Materials <em>requests.</em></h1>
    <p className="page-lead">Review, edit or remove submitted craft-material requests. This demo keeps orders in app state for the current session.</p>
    {orders.length === 0 ? <div className="empty-state"><h2>No requests yet</h2><p>Submit a materials request from your cart and it will appear here.</p><a href="/" className="btn btn-dark rounded-pill px-4">Find a craft idea</a></div> : <div className="orders-list">
      {orders.map(order => {
        const isEditing = editingOrderId === order.id
        const items = isEditing ? editValues.items : order.items
        const total = isEditing ? calculateTotal(items) : Number(order.total)

        return <article className="order-card" key={order.id}>
          <div className="order-card-top"><div><p className="eyebrow">{order.id}</p><h2>{order.customerName}</h2></div><span className="order-status">{order.status}</span></div>
          <p className="order-date">Submitted {order.createdAt}</p>
          <ul className="order-item-list">{items.map(item => <li key={item.product_id}>
            {isEditing ? <><span>{item.name}</span><span className="order-item-edit-actions">
              <button type="button" onClick={() => changeQuantity(item.product_id, -1)} aria-label={'Decrease ' + item.name}>−</button>
              <span>{item.quantity}</span>
              <button type="button" onClick={() => changeQuantity(item.product_id, 1)} aria-label={'Increase ' + item.name}>+</button>
              <button type="button" className="order-item-remove" onClick={() => removeItem(item.product_id)}>Remove</button>
            </span></> : <><span>{item.name} × {item.quantity}</span><strong>${(item.price * item.quantity).toFixed(2)}</strong></>}
          </li>)}</ul>
          {isEditing && <div className="add-order-item-row">
            <select className="form-select" aria-label="Choose a material to add" value={newProductId} onChange={event => setNewProductId(event.target.value)}>
              <option value="">Choose a material to add</option>
              {products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
            </select>
            <button type="button" className="btn btn-outline-dark btn-sm rounded-pill" onClick={addItem} disabled={!newProductId}>Add</button>
          </div>}
          <div className="order-total"><span>Estimated total</span><strong>${total.toFixed(2)}</strong></div>
          {isEditing ? <form className="edit-order-form" onSubmit={saveEdit}>
            <label className="form-label" htmlFor={'edit-name-' + order.id}>Name</label>
            <input id={'edit-name-' + order.id} className="form-control" required maxLength="80" value={editValues.customerName} onChange={event => setEditValues({ ...editValues, customerName: event.target.value })} />
            <label className="form-label mt-2" htmlFor={'edit-notes-' + order.id}>Project notes</label>
            <textarea id={'edit-notes-' + order.id} className="form-control" rows="3" value={editValues.notes} onChange={event => setEditValues({ ...editValues, notes: event.target.value })} />
            <button className="btn btn-dark btn-sm rounded-pill mt-3" type="submit">Save changes</button>
            <button className="btn btn-outline-secondary btn-sm rounded-pill mt-3 ms-2" type="button" onClick={() => setEditingOrderId(null)}>Cancel</button>
          </form> : <>
            {order.notes && <p className="order-notes">“{order.notes}”</p>}
            <div className="order-actions"><button type="button" className="btn btn-outline-dark btn-sm rounded-pill" onClick={() => beginEdit(order)}>Edit order</button><button type="button" className="btn btn-outline-danger btn-sm rounded-pill" onClick={() => handleDelete(order.id)}>Delete order</button></div>
          </>}
        </article>
      })}
    </div>}
  </div>
}
