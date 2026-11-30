import { Link, useLocation } from 'wouter'
import { useCart } from '../state/CartStore.jsx'

export default function Navbar() {
  const [location] = useLocation()
  const { cart } = useCart()
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0)

  const navLink = (path, label) => <Link href={path} className={'nav-link ' + (location === path ? 'active' : '')}>
    {label}{path === '/cart' && <span className="cart-count">{cartCount}</span>}
  </Link>

  return <nav className="navbar navbar-expand-lg craft-navbar sticky-top">
    <div className="container">
      <Link href="/" className="navbar-brand"><span className="brand-mark">C</span> CraftMate</Link>
      <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#craftNav" aria-controls="craftNav" aria-expanded="false" aria-label="Toggle navigation">
        <span className="navbar-toggler-icon" />
      </button>
      <div className="collapse navbar-collapse" id="craftNav">
        <div className="navbar-nav ms-auto align-items-lg-center gap-lg-2">
          {navLink('/', 'Craft ideas')}
          {navLink('/planner', 'AI craft planner')}
          {navLink('/cart', 'Materials cart')}
          {navLink('/orders', 'Orders')}
        </div>
      </div>
    </div>
  </nav>
}
