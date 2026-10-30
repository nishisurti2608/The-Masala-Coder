import { useState } from 'react'
import type { ReactNode } from 'react'

// FR-005/010: navigation and external delivery referrals only; pickup checkout stays separate.
export function StorefrontHeader({ view, onHome, onMenu, onAbout, children }: {
  view: string
  onHome?: () => void
  onMenu?: () => void
  onAbout?: () => void
  children?: ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  return <header className="site-header">
    <div className="header-inner content-width">
      <a className="brand" href="#home" onClick={onHome} aria-label="TMC home"><img src="/images/tmc-logo.webp" alt="TMC — The Masala Coder" width="360" height="210" /></a>
      <nav id="site-navigation" className={`main-nav${menuOpen ? ' main-nav-open' : ''}`} aria-label="Main navigation" onClick={() => setMenuOpen(false)}>
        <a href="#home" aria-current={view === 'home' ? 'page' : undefined} onClick={onHome}>Home</a>
        <a href="#menu" aria-current={view === 'menu' ? 'page' : undefined} onClick={onMenu}>Menu</a>
        <a href="#about" aria-current={view === 'about' ? 'page' : undefined} onClick={onAbout}>About Us</a>
        <a href="#track" aria-current={view === 'track' ? 'page' : undefined}>Track Order</a>
        <a href="#visit" onClick={onHome}>Visit Us</a>
      </nav>
      <a className="order-pickup" href="#menu" onClick={onMenu}>Order Pickup</a>
      <details className="delivery-dropdown">
        <summary>Order Delivery <span aria-hidden="true">⌄</span></summary>
        <div className="delivery-options">
          <p>Choose a delivery service</p>
          <a href="https://www.doordash.com/en-CA/store/the-masala-coder-tmc-mississauga-35306389/" target="_blank" rel="noopener noreferrer"><span className="delivery-service"><span className="delivery-logo"><img src="/images/delivery/doordash.png" alt="" width="32" height="32" /></span>DoorDash</span></a>
          <a href="https://www.ubereats.com/ca/store/the-masala-coder/3ZQLEtGMVoy5K-chKgMmtQ" target="_blank" rel="noopener noreferrer"><span className="delivery-service"><span className="delivery-logo"><img src="/images/delivery/uber-eats.png" alt="" width="32" height="32" /></span>Uber Eats</span></a>
          <a href="https://skipthedishes.com/the-masala-coder" target="_blank" rel="noopener noreferrer"><span className="delivery-service"><span className="delivery-logo"><img src="/images/delivery/skip.png" alt="" width="32" height="32" /></span>SkipTheDishes</span></a>
        </div>
      </details>
      {children}
      <button className="nav-toggle" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="site-navigation" onClick={() => setMenuOpen(!menuOpen)}><span /><span /><span /></button>
    </div>
  </header>
}
