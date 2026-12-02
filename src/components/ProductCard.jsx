import ImageTile from './ImageTile.jsx'

export default function ProductCard({ product, quantity, checked, onCheck, reason }) {
  return <label className={'product-card ' + (checked ? 'product-card-selected' : '')}>
    <ImageTile asset="/images/craft-materials.png" position={product.imagePosition} alt={product.name} className="product-photo" />
    <span className="product-card-body">
      <span className="product-card-heading">
        <span className="product-card-name">{product.name}</span>
        {typeof product.price === 'number' && <span className="product-price">{product.catalogueStatus === 'new' ? 'Est. ' : ''}${product.price.toFixed(2)}</span>}
      </span>
      {product.catalogueStatus === 'new' && <span className="suggested-quantity">New suggestion · saved to catalogue with your request</span>}
      <span className="product-description">{product.description}</span>
      {quantity > 0 && <span className="suggested-quantity">Suggested quantity: {quantity}</span>}
      {reason && <span className="ai-reason">{reason}</span>}
      {onCheck && <span className="product-check-row"><input type="checkbox" checked={checked} onChange={onCheck} /> Add this material</span>}
    </span>
  </label>
}
