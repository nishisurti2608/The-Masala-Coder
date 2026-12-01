import type { ItemPreferences } from './menuChoices.ts'
import { addConfiguredItem } from './menuAddons.ts'
import type { AddonSelection } from './menuAddons.ts'
import { MenuQuantity } from './MenuQuantity'
import { ChoiceDialog, SuggestionsDialog } from './MenuSuggestions'
import { allowsSwaminarayan, selectionKey, selectionParts, itemQuantity, upgradeSelection } from './menuChoices.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { changePreviewQuantity, previewSubtotalCents } from './previewCart'
import { menuPhoto } from './menuPresentation'
import { HomePage, PickupDetails } from './HomePage'
import { AboutPage } from './AboutPage'
import { CheckoutReview } from './CheckoutReview'
import { KitchenDashboard } from './KitchenDashboard'
import { TrackOrderLookup } from './TrackOrderLookup'
import { usePickupAvailability } from './usePickupAvailability'
import { canStartPickup, kitchenClosed, pickupAvailabilityText } from './pickupOrderingState'
import { PickupOrderingNotice } from './PickupAvailability'
import { PostPaymentPage } from './PostPaymentPage'
import { TestPaymentStatus } from './TestPaymentStatus'
import { Icon } from './Icon'
import { StorefrontHeader } from './StorefrontHeader'
import { CartLine } from './CartLine'
import './App.css'

type MenuItem = { id: string; name: string; category: string; price: number; image?: string }

const categories = ['All items', 'Snacks', 'Burgers & fries', 'Indo Chinese', 'Combos', 'Drinks', 'Extras']

// Prices and item names below are transcribed from the restaurant's supplied menu.
const menuItems: MenuItem[] = [
  { id: 'aloo-puff', name: 'Aloo Puff', category: 'Snacks', price: 2.99 },
  { id: 'amul-cheese-puff', name: 'Amul Cheese Puff', category: 'Snacks', price: 4.99 },
  { id: 'amul-cheese-dabeli', name: 'Amul Cheese Dabeli', category: 'Snacks', price: 4.99 },
  { id: 'dabeli-one', name: 'Dabeli', category: 'Snacks', price: 3.99 },
  { id: 'dabeli-two', name: 'Dabeli · 2 pieces', category: 'Snacks', price: 6.99 },
  { id: 'vada-pav-one', name: 'Vada Pav', category: 'Snacks', price: 3.99 },
  { id: 'vada-pav-two', name: 'Vada Pav · 2 pieces', category: 'Snacks', price: 6.99 },
  { id: 'malai-garlic-puff', name: 'Malai Garlic Puff', category: 'Snacks', price: 4.99 },
  { id: 'samosa-two', name: 'Samosa · 2 pieces', category: 'Snacks', price: 3.49 },
  { id: 'sev-malai-garlic-puff', name: 'Sev Malai Garlic Puff', category: 'Snacks', price: 4.99 },
  { id: 'pav-bhaji', name: 'Pav Bhaji', category: 'Snacks', price: 7.49 },
  { id: 'tava-pulao', name: 'Tava Pulao', category: 'Snacks', price: 7.99 },
  { id: 'chole-samosa-chaat', name: 'Chole Samosa Chaat', category: 'Snacks', price: 6.99 },
  { id: 'samosa-chaat', name: 'Samosa Chaat', category: 'Snacks', price: 6.49 },
  { id: 'bhakhari-pizza', name: 'Ahmedabad Style Bhakhari Pizza', category: 'Snacks', price: 9.99 },

  { id: 'paneer-royal', name: 'Paneer Royal Burger', category: 'Burgers & fries', price: 8.99, image: '/images/paneer-royal.webp' },
  { id: 'spicy-paneer-royal', name: 'Spicy Paneer Royal', category: 'Burgers & fries', price: 9.49, image: '/images/spicy-paneer-royal.webp' },
  { id: 'veggie-burger', name: 'Veggie Burger', category: 'Burgers & fries', price: 6.49, image: '/images/veggie-burger.webp' },
  { id: 'spicy-veggie-burger', name: 'Spicy Veggie Burger', category: 'Burgers & fries', price: 7.49, image: '/images/spicy-veggie-burger.webp' },
  { id: 'noodle-burger', name: 'Noodle Burger', category: 'Burgers & fries', price: 9.99, image: '/images/noodle-burger.webp' },
  { id: 'peri-peri-fries', name: 'Peri Peri Fries', category: 'Burgers & fries', price: 6.49, image: '/images/peri-peri-fries.webp' },
  { id: 'fries', name: 'Fries', category: 'Burgers & fries' , price: 5.49 },

  { id: 'manchurian', name: 'Veg Manchurian Dry', category: 'Indo Chinese', price: 12.99 },
  { id: 'paneer-chilly', name: 'Paneer Chilly', category: 'Indo Chinese', price: 14.99 },
  { id: 'fried-rice', name: 'Veg Schezwan Rice', category: 'Indo Chinese', price: 12.99 },
  { id: 'veg-noodles', name: 'Veg Noodles', category: 'Indo Chinese', price: 12.99 },

  { id: 'pav-bhaji-tava-pulao', name: 'Pav Bhaji and Tava Pulao', category: 'Combos', price: 12.99 },
  { id: 'chole-kulcha', name: 'Chole with Kulcha', category: 'Combos', price: 10.99 },
  { id: 'chole-rice', name: 'Chole Rice', category: 'Combos', price: 9.99 },
  { id: 'rajma-chawal', name: 'Rajma Chawal', category: 'Combos', price: 8.99 },
  { id: 'paneer-naan', name: 'TMC Special Paneer with Naan', category: 'Combos', price: 9.99 },
  { id: 'paneer-rice', name: 'TMC Special Paneer with Rice', category: 'Combos', price: 9.99 },
  { id: 'cheese-paneer-naan', name: 'TMC Cheese Special with Naan', category: 'Combos', price: 16.99 },

  { id: 'pop', name: 'Pop', category: 'Drinks', price: 1.49 },
  { id: 'tea', name: 'Tea', category: 'Drinks', price: 3.49 },
  { id: 'thums-up', name: 'Thums Up', category: 'Drinks', price: 1.99 },
  { id: 'water', name: 'Water Bottle', category: 'Drinks', price: 1.49 },

  { id: 'chutney', name: 'Chutney', category: 'Extras', price: 1.00 },
  { id: 'extra-cheese', name: 'Extra Cheese', category: 'Extras', price: 1.99 },
  { id: 'garlic-naan', name: 'Garlic Naan', category: 'Extras', price: 1.49 },
  { id: 'extra-naan', name: 'Extra Naan', category: 'Extras', price: 1.49 },
  { id: 'extra-kulcha', name: 'Extra Kulcha', category: 'Extras', price: 1.00 },
  { id: 'garlic-chutney', name: 'Garlic Chutney', category: 'Extras', price: 1.00 },
  { id: 'spicy-dip', name: 'Spicy Dip', category: 'Extras', price: 1.49 },
  { id: 'butter-bun', name: 'Butter Bun', category: 'Extras', price: 1.00 },
  { id: 'cheddar-cheese-slice', name: 'Cheddar Cheese Slice', category: 'Burgers & fries', price: 0.99 },
]

const photoAlt: Record<string, string> = {
  'paneer-royal': 'Paneer burger', 'spicy-paneer-royal': 'Spicy paneer burger',
  'veggie-burger': 'Veggie burger', 'spicy-veggie-burger': 'Spicy veggie burger',
  'veg-noodles': 'Hakka noodles',
  'vada-pav-one': 'Vada pav', 'vada-pav-two': 'Vada pav — portion size as listed',
  'noodle-burger': 'Noodle burger', 'peri-peri-fries': 'Peri peri fries',
}

function App() {
  const [category, setCategory] = useState('All items')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [choiceRequest, setChoiceRequest] = useState<string | null>(null)
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const cartDialog = useRef<HTMLDialogElement>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [view, setView] = useState(() => window.location.hash === '#track' ? 'track' : window.location.hash === '#kitchen' ? 'kitchen' : window.location.hash.startsWith('#payment/') ? 'payment' : window.location.hash === '#about' ? 'about' : window.location.hash === '#menu' ? 'menu' : 'home')
  const readiness=usePickupAvailability(view !== 'kitchen' && view !== 'payment')
  const orderingEnabled=canStartPickup(readiness)
  const isClosed=kitchenClosed(readiness)
  useEffect(() => {
    const updateView = () => {
      const hash = window.location.hash
      if (hash === '#track') setView('track')
      else if (hash === '#kitchen') setView('kitchen')
      else if (hash.startsWith('#payment/')) setView('payment')
      else if (hash === '#about') setView('about')
      else if (hash === '#menu') setView('menu')
      else if (['', '#home', '#visit', '#categories', '#kitchen'].includes(hash)) setView('home')
    }
    window.addEventListener('hashchange', updateView)
    return () => window.removeEventListener('hashchange', updateView)
  }, [])
  useEffect(() => {
    document.title = view === 'kitchen' ? 'TMC | Test Kitchen' : view === 'track' ? 'TMC | Track Your Order' : view === 'payment' ? 'TMC | Track Your Pickup' : view === 'about' ? 'TMC | About Us' : view === 'menu' ? 'TMC | Pickup Menu' : 'TMC | Fresh for Pickup'
    // Wait until the destination view exists before scrolling to its section.
    const hash = window.location.hash
    if (!['#about', '#menu', '#visit', '#home', '#categories', '#kitchen'].includes(hash)) return
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [view])
  const browseMenu = (selectedCategory = 'All items') => {
    setCategory(selectedCategory)
    setSearch('')
    setView('menu')
  }


  const visibleItems = useMemo(() => menuItems.filter((item) => {
    const matchesCategory = category === 'All items' || item.category === category
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase())
    return matchesCategory && matchesSearch
  }), [category, search])
  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)
  const cartTotalCents = previewSubtotalCents(menuItems, cart)

  const addItem = (id: string, choice?: string, additions: AddonSelection[] = [], preferences?: ItemPreferences) => {
    if (!orderingEnabled) return
    if (preferences === undefined) { setSuggestion(null); setChoiceRequest(id); return }
    const key = selectionKey(id, choice, preferences)
    setCart(current => addConfiguredItem(current, id, choice, additions, preferences))
    if (['vada-pav-one', 'dabeli-one', 'pav-bhaji', 'tava-pulao', 'pav-bhaji-tava-pulao'].includes(id)) setSuggestion(key)
  }
  const removeMenuItem = (id: string) => {
    const key = Object.keys(cart).find(key => selectionParts(key).id === id)
    if (key) setCart(current => changePreviewQuantity(current, key, -1))
  }
  const removeItem = (id: string) => setCart((current) => changePreviewQuantity(current, id, -1))
  const closeCart = () => {
    cartDialog.current?.close()
    setReviewOpen(false)
  }

  if (view === 'kitchen') return <KitchenDashboard />
  if (view === 'payment') return <PostPaymentPage><TestPaymentStatus /></PostPaymentPage>

  return (
    <div className="site-shell" id="home">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <StorefrontHeader view={view} onHome={() => setView('home')} onMenu={() => browseMenu()} onAbout={() => setView('about')}>
          <button className="cart-button" type="button" onClick={() => cartDialog.current?.showModal()} aria-label={`Open cart, ${cartCount} items`}><Icon name="bag" /><span>${(cartTotalCents / 100).toFixed(2)}</span><b>{cartCount}</b></button>
          <a className="header-phone" href="tel:+16478768813" aria-label="Call TMC"><Icon name="phone" /></a>
      </StorefrontHeader>
      <main id="main-content">
      {!orderingEnabled && <PickupOrderingNotice status={readiness} />}
      {view === 'track' ? <TrackOrderLookup /> : view === 'about' ? <AboutPage onBrowse={() => browseMenu()} /> : view === 'home' ? <HomePage orderingEnabled={orderingEnabled} pickupLabel={pickupAvailabilityText(readiness)} items={menuItems} categories={categories} onBrowse={browseMenu} onAdd={addItem} /> : <>
      <section className="menu-section content-width" id="menu">
        <div className="section-heading">
          <div><p className="eyebrow">FROM OUR KITCHEN</p><h1>Pickup menu</h1></div>
          <p className="menu-subtitle">Browse the menu, then add your picks to your cart.</p>
        </div>
        <div className="menu-tools">
          <div className="category-tabs" role="group" aria-label="Filter menu by category">
            {categories.map((item) => <button key={item} className={category === item ? 'category-active' : ''} aria-pressed={category === item} onClick={() => setCategory(item)} type="button">{item}</button>)}
          </div>
          <label className="search-box"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search menu" aria-label="Search menu" /></label>
        </div>
        <div className="menu-count">{visibleItems.length} {visibleItems.length === 1 ? 'item' : 'items'}</div>
        {visibleItems.length ? <div className="menu-grid">
          {visibleItems.map((item) => (
            <article className="menu-card" key={item.id}>
              <div className={`menu-photo ${menuPhoto(item) ? '' : 'menu-photo-placeholder'}`}>
                {menuPhoto(item) ? <img src={menuPhoto(item)} alt={photoAlt[item.id] ?? item.name} loading="lazy" /> : <span className="category-mark" aria-hidden="true">{item.category === 'Drinks' ? '◌' : item.category === 'Extras' ? '+' : item.category === 'Combos' ? '✦' : 'TMC'}</span>}
                <span className="category-label">{item.category}</span>
              </div>
              <div className="menu-card-body">
                <div className="item-title-row"><h3>{item.name}</h3><strong>${item.price.toFixed(2)}</strong></div>
                <>{allowsSwaminarayan(item.id) && <span className="swaminarayan-badge">Swaminarayan available</span>}</><p className="item-note">{item.category === 'Extras' ? 'Optional menu extra' : item.category === 'Combos' ? 'TMC combo' : item.category === 'Drinks' ? 'Add a drink to your pickup' : 'Prepared fresh for pickup'}</p>
                <MenuQuantity name={item.name} quantity={itemQuantity(cart, item.id)} enabled={orderingEnabled} closed={isClosed} onAdd={() => addItem(item.id)} onRemove={() => removeMenuItem(item.id)} />
              </div>
            </article>
          ))}
        </div> : <div className="no-results">No menu items match “{search}”.</div>}
      </section>

      </>}
      {view !== 'about' && <PickupDetails onBrowse={() => browseMenu()} />}
      </main>
      <footer className="site-footer content-width">
        <div className="footer-grid">
          <div><a className="footer-brand" href="#home" onClick={() => setView('home')}>TMC <span>PICKUP ONLY</span></a><p>Indian street food favourites.<br />Your next pickup starts here.</p></div>
          <div><h3>Location &amp; Contact</h3><p>1725 Matheson Blvd Unit #3<br />Mississauga, ON L4W 1Z1</p><p>Phone: <a href="tel:+16478768813">(647) 876-8813</a></p></div>
          <div><h3>Kitchen Hours</h3><p>Mon–Sat: 10:00 a.m.–1:00 a.m.<br />Sun: 11:00 a.m.–1:00 a.m.</p><span className="footer-timezone">America/Toronto</span></div>
          <div className="footer-nav"><h3>Quick Navigation</h3><a href="#home" aria-current={view === 'home' ? 'page' : undefined} onClick={() => setView('home')}>Home</a><a href="#menu" aria-current={view === 'menu' ? 'page' : undefined} onClick={() => browseMenu()}>Pickup Menu</a><a href="#about" aria-current={view === 'about' ? 'page' : undefined} onClick={() => setView('about')}>About Us</a><a href="#track" aria-current={view === 'track' ? 'page' : undefined}>Track order</a><a href="#visit" onClick={() => setView('home')}>Visit Us</a><a href="#kitchen" onClick={() => setView('kitchen')}>Kitchen (test)</a></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} TMC. Pickup orders only at our Mississauga kitchen.</span><span>Sandbox testing · Live payments disabled</span></div>
      </footer>

      {choiceRequest && <ChoiceDialog key={choiceRequest} item={menuItems.find(item => item.id === choiceRequest)!} items={menuItems} enabled={orderingEnabled} onClose={() => setChoiceRequest(null)} onConfirm={(choice, additions, preferences) => { const id = choiceRequest; setChoiceRequest(null); addItem(id, choice, additions, preferences) }} />}
      {suggestion && <SuggestionsDialog key={suggestion} item={menuItems.find(item => item.id === selectionParts(suggestion).id)!} items={menuItems} enabled={orderingEnabled} onClose={() => setSuggestion(null)} onAdd={id => addItem(id)} onUpgrade={id => {
        if (!orderingEnabled || !cart[suggestion]) return
        setCart(current => upgradeSelection(current, suggestion, selectionKey(id, selectionParts(suggestion).choice, selectionParts(suggestion))))
        setSuggestion(id === 'pav-bhaji-tava-pulao' ? selectionKey(id, selectionParts(suggestion).choice, selectionParts(suggestion)) : null)
      }} />}
      <dialog ref={cartDialog} className="drawer-backdrop" aria-labelledby="cart-heading" onClose={() => setReviewOpen(false)} onClick={(event) => {
        if (event.target === event.currentTarget) closeCart()
      }}>
        <div className="cart-drawer">
          {!orderingEnabled && <p className="quote-error" role="status">{isClosed ? 'Kitchen is closed.' : 'Pickup ordering temporarily unavailable. We’re checking the kitchen connection.'} Your cart is saved on this page.</p>}
          <div className="drawer-heading"><div><p className="eyebrow">PREVIEW ONLY</p><h2 id="cart-heading">Pickup cart</h2></div><button className="close-button" type="button" onClick={closeCart} aria-label="Close cart" autoFocus>×</button></div>
          {reviewOpen && cartCount > 0 ? <CheckoutReview readiness={readiness} cart={cart} onBack={() => setReviewOpen(false)} /> : cartCount === 0 ? <div className="empty-cart"><Icon name="cart" /><p>Your cart is empty.</p><button className="add-button" type="button" onClick={closeCart}>Browse menu</button></div> : <>
            <div className="cart-lines">{Object.entries(cart).map(([key, quantity]) => { const { id, choice, swaminarayan, instructions } = selectionParts(key); const item = menuItems.find(item => item.id === id)!; return <CartLine key={key} item={{ ...item, name: choice ? `${item.name} · ${choice}` : item.name }} instructions={instructions} swaminarayan={swaminarayan} quantity={quantity} orderingEnabled={orderingEnabled} onAdd={() => { if (!orderingEnabled) return; if (id === 'pop') addItem('pop'); else setCart(current => changePreviewQuantity(current, key, 1)) }} onRemove={() => removeItem(key)} /> })}</div>
            <div className="cart-total" aria-live="polite" aria-atomic="true"><span>Subtotal (CAD, before tax)</span><strong>${(cartTotalCents / 100).toFixed(2)}</strong></div>
            <div className="checkout-block"><strong>Local test checkout</strong><span>Review your details and total before starting a sandbox payment. Only a verified test payment creates a test kitchen ticket.</span></div>
            <button className="button-primary" style={{ marginTop: 12 }} type="button" disabled={!orderingEnabled} onClick={() => setReviewOpen(true)}>{isClosed ? 'Kitchen is closed' : 'Review pickup details'}</button>
            <button className="checkout-disabled" type="button" disabled>Live payments disabled</button>
          </>}
        </div>
      </dialog>
    </div>
  )
}

export default App
