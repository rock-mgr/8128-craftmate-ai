import ProductImage from './ProductImage.jsx'

export default function ProductCard({ product, quantity, checked, onCheck, reason, themeMaterialImage, themeMaterialPosition }) {
  return <article className={'product-card ' + (checked ? 'product-card-selected' : '')}>
    <ProductImage product={product} className="product-photo" fallbackImage={themeMaterialImage || product.fallbackImageUrl} fallbackPosition={themeMaterialPosition} />
    <div className="product-card-body">
      <div className="product-card-heading">
        <span className="product-card-name">{product.name}</span>
        {typeof product.price === 'number' && <span className="product-price">S${product.price.toFixed(2)}</span>}
      </div>
      {product.sizeDetails && <span className="suggested-quantity">Size: {product.sizeDetails}</span>}
      <span className="product-description">{product.description}</span>
      {quantity > 0 && <span className="suggested-quantity">Suggested quantity: {quantity}</span>}
      {reason && <span className="ai-reason">{reason}</span>}
      {product.sourceName && <span className="suggested-quantity">Seller: {product.sourceName}</span>}
      {product.productUrl && <a className="source-link" href={product.productUrl} target="_blank" rel="noreferrer">View product listing ↗</a>}
      {onCheck && <label className="product-check-row"><input type="checkbox" checked={checked} onChange={onCheck} /> Add this material</label>}
    </div>
  </article>
}
