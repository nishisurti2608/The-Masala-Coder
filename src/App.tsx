import { useMemo, useRef, useState } from 'react'
import { changePreviewQuantity, previewLineCents, previewSubtotalCents } from './previewCart'
import './App.css'

type MenuItem = { id: string; name: string; category: string; price: number; image?: string }

const categories = ['All items', 'Snacks', 'Burgers & fries', 'Chinese', 'Combos', 'Drinks', 'Extras']

// Prices and item names below are transcribed from the restaurant's supplied menu.
const menuItems: MenuItem[] = [
  { id: 'aloo-fat', name: 'Aloo Fat', category: 'Snacks', price: 2.99 },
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

  { id: 'manchurian', name: 'Veg Manchurian Dry', category: 'Chinese', price: 12.99 },
  { id: 'paneer-chilly', name: 'Paneer Chilly', category: 'Chinese', price: 14.99 },
  { id: 'fried-rice', name: 'Veg Fried Rice', category: 'Chinese', price: 12.99 },
  { id: 'veg-noodles', name: 'Veg Noodles', category: 'Chinese', price: 12.99 },
  { id: 'chinese-bhel', name: 'Chinese Bhel', category: 'Chinese', price: 16.99 },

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
]

const photoAlt: Record<string, string> = {
  'paneer-royal': 'Paneer burger', 'spicy-paneer-royal': 'Spicy paneer burger',
  'veggie-burger': 'Veggie burger', 'spicy-veggie-burger': 'Spicy veggie burger',
  'noodle-burger': 'Noodle burger', 'peri-peri-fries': 'Peri peri fries',
}

function App() {
  const [category, setCategory] = useState('All items')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<Record<string, number>>({})
  const cartDialog = useRef<HTMLDialogElement>(null)
  const [scheduleMode, setScheduleMode] = useState<'asap' | 'later'>('asap')

  const visibleItems = useMemo(() => menuItems.filter((item) => {
    const matchesCategory = category === 'All items' || item.category === category
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase())
    return matchesCategory && matchesSearch
  }), [category, search])
  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)
  const cartTotalCents = previewSubtotalCents(menuItems, cart)

  const addItem = (id: string) => setCart((current) => changePreviewQuantity(current, id, 1))
  const removeItem = (id: string) => setCart((current) => changePreviewQuantity(current, id, -1))
  const closeCart = () => cartDialog.current?.close()

  return (
    <main className="site-shell">
      <div className="pickup-strip">
        <span><b>PICKUP ONLY</b><span className="strip-divider">·</span>1725 Matheson Blvd Unit #3, Mississauga, ON</span>
        <a href="tel:+16478768813">Call (647) 876-8813</a>
      </div>

      <header className="site-header">
        <a className="brand" href="#top" aria-label="TMC home">
          <span className="brand-mark" aria-hidden="true">TMC</span>
          <span className="brand-copy"><strong>TMC</strong><small>MISSISSAUGA · PICKUP</small></span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-active" href="#menu">Pickup menu</a>
          <a href="#visit">Visit us</a>
        </nav>
        <button className="cart-button" type="button" onClick={() => cartDialog.current?.showModal()} aria-label={`Open preview cart, ${cartCount} items`}>
          <span aria-hidden="true">▣</span><span>Cart</span><b>{cartCount}</b>
        </button>
      </header>

      <section className="preview-note" role="status">
        <span className="note-icon" aria-hidden="true">✳</span>
        <div><strong>Menu loaded</strong><span>These items and prices came from your list. Online payment is not enabled yet, so this preview cannot place an order.</span></div>
        <span className="preview-badge">PICKUP MENU</span>
      </section>

      <section className="order-controls" aria-label="Pickup timing">
        <div className="mode-tabs" role="group" aria-label="Pickup timing option">
          <button className={scheduleMode === 'asap' ? 'mode-selected' : ''} onClick={() => setScheduleMode('asap')} type="button"><span>⚡</span> ASAP</button>
          <button className={scheduleMode === 'later' ? 'mode-selected' : ''} onClick={() => setScheduleMode('later')} type="button"><span>◷</span> Schedule for later</button>
        </div>
        <div className="ready-copy"><span className="online-dot" />{scheduleMode === 'asap' ? 'Ready in about 30 minutes' : '30-minute pickup windows for later today'}</div>
        <span className="pickup-chip">Store pickup</span>
      </section>

      <section className="menu-intro" id="top">
        <div className="intro-copy">
          <p className="eyebrow">TMC · MISSISSAUGA</p>
          <h1>Good food, ready<br /><span>when you are.</span></h1>
          <p>Choose from your pickup menu and collect your order at our Mississauga location.</p>
          <a className="intro-link" href="#menu">Browse the menu <span aria-hidden="true">↓</span></a>
        </div>
        <div className="intro-art" aria-label="TMC Paneer Royal burger">
          <img src="/images/paneer-royal.webp" alt="Paneer Royal burger" />
          <div className="art-sticker"><span>MADE FRESH</span><b>for pickup</b></div>
        </div>
      </section>

      <section className="menu-section" id="menu">
        <div className="section-heading">
          <div><p className="eyebrow">FROM OUR KITCHEN</p><h2>Pickup menu</h2></div>
          <p className="menu-subtitle">Browse the menu, then add your picks to the preview cart.</p>
        </div>
        <div className="menu-tools">
          <div className="category-tabs" role="group" aria-label="Filter menu by category">
            {categories.map((item) => <button key={item} className={category === item ? 'category-active' : ''} onClick={() => setCategory(item)} type="button">{item}</button>)}
          </div>
          <label className="search-box"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search menu" aria-label="Search menu" /></label>
        </div>
        <div className="menu-count">{visibleItems.length} {visibleItems.length === 1 ? 'item' : 'items'}</div>
        {visibleItems.length ? <div className="menu-grid">
          {visibleItems.map((item) => (
            <article className="menu-card" key={item.id}>
              <div className={`menu-photo ${item.image ? '' : 'menu-photo-placeholder'}`}>
                {item.image ? <img src={item.image} alt={photoAlt[item.id] ?? item.name} /> : <span className="category-mark" aria-hidden="true">{item.category === 'Drinks' ? '◌' : item.category === 'Extras' ? '+' : item.category === 'Combos' ? '✦' : 'TMC'}</span>}
                <span className="category-label">{item.category}</span>
              </div>
              <div className="menu-card-body">
                <div className="item-title-row"><h3>{item.name}</h3><strong>${item.price.toFixed(2)}</strong></div>
                <p className="item-note">{item.category === 'Extras' ? 'Optional menu extra' : item.category === 'Combos' ? 'TMC combo' : item.category === 'Drinks' ? 'Add a drink to your pickup' : 'Prepared fresh for pickup'}</p>
                <button className="add-button" type="button" onClick={() => addItem(item.id)}><span>+</span> Add to preview cart</button>
              </div>
            </article>
          ))}
        </div> : <div className="no-results">No menu items match “{search}”.</div>}
      </section>

      <section className="pickup-details" id="visit">
        <div className="detail-icon" aria-hidden="true">⌖</div>
        <div><p className="eyebrow">PICKUP IN MISSISSAUGA</p><h2>Come by when it’s ready.</h2><p>1725 Matheson Blvd Unit #3, Mississauga, ON L4W 1Z1</p></div>
        <div className="hours"><strong>Hours</strong><span>Mon–Sat · 10:00 a.m.–1:00 a.m.</span><span>Sunday · 11:00 a.m.–1:00 a.m.</span></div>
        <a className="phone-button" href="tel:+16478768813">Call the restaurant ↗</a>
      </section>

      <footer className="site-footer"><span>© {new Date().getFullYear()} TMC</span><span>Pickup only · Mississauga, Ontario</span></footer>

      <dialog ref={cartDialog} className="drawer-backdrop" aria-labelledby="cart-heading" onClick={(event) => {
        if (event.target === event.currentTarget) closeCart()
      }}>
        <div className="cart-drawer">
          <div className="drawer-heading"><div><p className="eyebrow">PREVIEW ONLY</p><h2 id="cart-heading">Pickup cart</h2></div><button className="close-button" type="button" onClick={closeCart} aria-label="Close cart" autoFocus>×</button></div>
          {cartCount === 0 ? <div className="empty-cart"><span aria-hidden="true">▣</span><p>Your cart is empty.</p><button className="add-button" type="button" onClick={closeCart}>Browse menu</button></div> : <>
            <div className="cart-lines">{menuItems.filter((item) => cart[item.id]).map((item) => (
              <div className="cart-line" key={item.id}>
                <div className="cart-line-details">
                  <span>{item.name}</span>
                  <div className="quantity-controls" role="group" aria-label={`Quantity for ${item.name}`}>
                    <button className="quantity-button" onClick={() => removeItem(item.id)} type="button" aria-label={`Remove one ${item.name}`}>−</button>
                    <b aria-live="polite" aria-atomic="true"><span className="sr-only">Quantity: </span>{cart[item.id]}</b>
                    <button className="quantity-button" onClick={() => addItem(item.id)} type="button" aria-label={`Add one ${item.name}`}>+</button>
                  </div>
                </div>
                <b>${(previewLineCents(item.price, cart[item.id]) / 100).toFixed(2)}</b>
              </div>
            ))}</div>
            <div className="cart-total" aria-live="polite" aria-atomic="true"><span>Subtotal (CAD, before tax)</span><strong>${(cartTotalCents / 100).toFixed(2)}</strong></div>
            <div className="checkout-block"><strong>Online checkout is not connected yet</strong><span>This is a menu preview only. No payment will be taken and no order will be sent to the kitchen.</span></div>
            <button className="checkout-disabled" type="button" disabled>Checkout not enabled</button>
          </>}
        </div>
      </dialog>
    </main>
  )
}

export default App
