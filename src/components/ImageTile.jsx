export default function ImageTile({ asset, position, alt, className = '' }) {
  const backgroundImage = 'url(' + asset + ')'
  return <div
    className={'image-tile image-' + position + ' ' + className}
    role="img"
    aria-label={alt}
    style={{ backgroundImage }}
  />
}
