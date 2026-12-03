import ImageTile from './ImageTile.jsx'

const validImagePositions = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

export default function ProductCard({ product, quantity, checked, onCheck, reason, themeMaterialImage, themeMaterialPosition }) {
  const imagePosition = validImagePositions.includes(product.imagePosition)
    ? product.imagePosition
    : (themeMaterialPosition || 'top-left')
  const imageAsset = product.imageAsset || themeMaterialImage

  return <label className={'product-card ' + (checked ? 'product-card-selected' : '')}>
    {product.imageUrl
      ? <img src={product.imageUrl} alt={product.name} className="product-photo" loading="lazy" />
      : imageAsset
        ? <ImageTile asset={imageAsset} position={imagePosition} alt={product.name} className="product-photo" />
        : <div className="product-photo d-flex align-items-center justify-content-center bg-light text-secondary text-center px-3" role="img" aria-label={`No matching theme image available for ${product.name}`}>No matching theme image available</div>}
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
