import ImageTile from './ImageTile.jsx'

const fallbackImages = {
  christmas: '/images/craft-materials-christmas1.png',
  newYear: '/images/craft-materials-chinese-new-year1.png',
  anniversary: '/images/craft-materials-anniversary1.png',
  religious: '/images/craft-materials-religious-celebrations1.png',
  festivals: '/images/craft-materials-festivals1.png',
  valentine: '/images/craft-materials-valentine1.png',
  general: '/images/craft-materials.png',
}

export function getProductFallbackImage(product = {}) {
  const tags = Array.isArray(product.tags) ? product.tags.join(' ') : String(product.tags || '')
  const text = `${product.name || ''} ${product.description || ''} ${tags}`.toLowerCase()

  if (/christmas|xmas|ornament/.test(text)) return fallbackImages.christmas
  if (/chinese new year|lunar new year|new year|origami|lantern|fairy lights/.test(text)) return fallbackImages.newYear
  if (/anniversary|wedding|rose|flower|floral|bouquet/.test(text)) return fallbackImages.anniversary
  if (/valentine/.test(text)) return fallbackImages.valentine
  if (/hari raya|deepavali|diwali|religious celebration|easter|ramadan/.test(text)) return fallbackImages.religious
  if (/festival|mid-autumn/.test(text)) return fallbackImages.festivals
  return fallbackImages.general
}

export default function ProductImage({ product, className, fallbackImage, fallbackPosition }) {
  const fallback = fallbackImage || product?.fallbackImageUrl || product?.imageAsset || getProductFallbackImage(product)
  const position = ['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(fallbackPosition)
    ? fallbackPosition
    : (['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(product?.fallbackImagePosition)
      ? product.fallbackImagePosition
      : (['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(product?.imagePosition) ? product.imagePosition : 'top-left'))

  if (fallback) {
    return <ImageTile asset={fallback} position={position} alt={`${product?.name || 'Craft'} materials image`} className={className} />
  }

  return <div className={`${className} product-photo-placeholder`} role="img" aria-label={`No image available for ${product?.name || 'this material'}`}>
    Image unavailable
  </div>
}
