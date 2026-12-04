const imagePositions = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

function getFittedImageSource(asset, position) {
  if (!asset || asset === '/images/craft-materials.png') return asset

  const safePosition = imagePositions.includes(position) ? position : 'top-left'
  const filename = asset.split('/').pop()
  const extensionIndex = filename.lastIndexOf('.')
  if (extensionIndex < 0) return asset

  const stem = filename.slice(0, extensionIndex)
  return `/images/tiles/${stem}--${safePosition}.webp`
}

export default function ImageTile({ asset, position, alt, className = '' }) {
  const safePosition = imagePositions.includes(position) ? position : 'top-left'
  return <img
    className={'image-tile image-' + safePosition + ' ' + className}
    src={getFittedImageSource(asset, safePosition)}
    alt={alt}
    loading="lazy"
    decoding="async"
  />
}
