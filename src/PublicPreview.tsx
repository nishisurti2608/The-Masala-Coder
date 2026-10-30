// FR-005/010/012: isolated public review of the latest storefront; browser state only.
import { useEffect, useRef, useState } from 'react'
import { HomePage, PickupDetails } from './HomePage'
import { AboutPage } from './AboutPage'
import { StorefrontHeader } from './StorefrontHeader'
import { Icon } from './Icon'
import { MenuQuantity } from './MenuQuantity'
import { CartLine } from './CartLine'
import { ChoiceDialog, SuggestionsDialog } from './MenuSuggestions'
import { addConfiguredItem } from './menuAddons.ts'
import { allowsSwaminarayan, itemQuantity, selectionKey, selectionParts, upgradeSelection } from './menuChoices.ts'
import { changePreviewQuantity, previewSubtotalCents } from './previewCart'
import { menuPhoto } from './menuPresentation'

type Item = { id: string; name: string; category: string; price: number; image?: string }
export function PublicPreview({ items }: { items: Item[] }) {
  const [page, setPage] = useState('home')
  const [category, setCategory] = useState('All items')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [choiceRequest, setChoiceRequest] = useState<string | null>(null)
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const categories = ['All items', ...new Set(items.map(item => item.category))]
  const browse = (selected = 'All items') => { setCategory(selected); setSearch('') }
  const add = (id: string) => { setSuggestion(null); setChoiceRequest(id) }
  const remove = (id: string) => {
    const key = Object.keys(cart).find(key => selectionParts(key).id === id)
    if (key) setCart(current => changePreviewQuantity(current, key, -1))
  }
  useEffect(() => {
    const navigate = () => {
      const hash = window.location.hash
      const next = ['#menu', '#about', '#track'].includes(hash) ? hash.slice(1) : 'home'
      setPage(next)
      document.title = `TMC | ${{ home: 'Home', menu: 'Menu', about: 'About Us', track: 'Track Order' }[next]}`
      requestAnimationFrame(() => document.getElementById(hash.slice(1) || 'home')?.scrollIntoView({ block: 'start' }))
    }
    navigate()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)
  const subtotal = previewSubtotalCents(items, cart)
  const selectedItem = items.find(item => item.id === choiceRequest)
  const suggestedItem = suggestion ? items.find(item => item.id === selectionParts(suggestion).id) : undefined
  const visible = items.filter(item => (category === 'All items' || item.category === category) && item.name.toLowerCase().includes(search.trim().toLowerCase()))
  return <div className="site-shell" id="home">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <StorefrontHeader view={page} onMenu={() => browse()}>
      <button className="cart-button preview-cart-open" type="button" onClick={() => dialog.current?.showModal()} aria-label={`Open cart, ${count} items`}><Icon name="bag" /><span>${(subtotal / 100).toFixed(2)}</span><b className="preview-cart-count">{count}</b></button>
      <a className="header-phone" href="tel:+16478768813" aria-label="Call TMC"><Icon name="phone" /></a>
    </StorefrontHeader>
    <main id="main-content">
      <div data-page="home" hidden={page !== 'home'}><HomePage items={items} categories={categories} orderingEnabled pickupLabel="Browse the TMC menu" onBrowse={browse} onAdd={add} /></div>
      <section data-page="menu" className="menu-section content-width" id="menu" hidden={page !== 'menu'}>
        <div className="section-heading"><div><p className="eyebrow">FROM OUR KITCHEN</p><h1>Pickup menu</h1></div><p className="menu-subtitle">Prices in CAD, before tax.</p></div>
        <div className="menu-tools"><div className="category-tabs" role="group" aria-label="Filter menu by category">{categories.map(name => <button key={name} type="button" aria-pressed={category === name} className={category === name ? 'category-active' : ''} onClick={() => setCategory(name)}>{name}</button>)}</div><label className="search-box"><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search menu" aria-label="Search menu" /></label></div>
        <div className="menu-count" role="status">{visible.length} {visible.length === 1 ? 'item' : 'items'}</div>
        <div className="menu-grid">{visible.map(item => <article className="menu-card" key={item.id}>
          <div className="menu-photo"><img src={menuPhoto(item)} alt={item.name} width="1000" height="1000" loading="lazy" /><span className="category-label">{item.category}</span></div>
          <div className="menu-card-body"><div className="item-title-row"><h2>{item.name}</h2><strong>${item.price.toFixed(2)}</strong></div>{allowsSwaminarayan(item.id) && <span className="swaminarayan-badge">Swaminarayan available</span>}<p className="item-note">{item.category === 'Extras' ? 'Optional menu extra' : item.category === 'Combos' ? 'TMC combo' : 'Pickup menu'}</p><MenuQuantity name={item.name} quantity={itemQuantity(cart, item.id)} enabled closed={false} onAdd={() => add(item.id)} onRemove={() => remove(item.id)} /></div>
        </article>)}</div>
        {!visible.length && <p className="no-results">No menu items match your search.</p>}
      </section>
      <div data-page="about" hidden={page !== 'about'}><AboutPage onBrowse={() => browse()} /></div>
      <section data-page="track" id="track" className="content-width preview-tracking" hidden={page !== 'track'}><p className="eyebrow">YOUR TMC ORDER</p><h1>Track Order</h1><p>Order tracking is not available on this menu preview.</p><p>For delivery orders, track your order through the service you used. For pickup questions, call <a href="tel:+16478768813">(647) 876-8813</a>.</p><a className="button-primary" href="#menu">Browse the Menu</a></section>
      {page !== 'about' && <PickupDetails onBrowse={() => browse()} />}
    </main>
    <footer className="site-footer content-width"><p>© 2026 TMC</p></footer>
    {selectedItem && <ChoiceDialog key={selectedItem.id} item={selectedItem} items={items} enabled onClose={() => setChoiceRequest(null)} onConfirm={(choice, additions, preferences) => {
      setCart(current => addConfiguredItem(current, selectedItem.id, choice, additions, preferences))
      setChoiceRequest(null)
      if (['vada-pav-one', 'dabeli-one', 'pav-bhaji', 'tava-pulao', 'pav-bhaji-tava-pulao'].includes(selectedItem.id)) setSuggestion(selectionKey(selectedItem.id, choice, preferences))
    }} />}
    {suggestedItem && suggestion && <SuggestionsDialog key={suggestion} item={suggestedItem} items={items} enabled onClose={() => setSuggestion(null)} onAdd={add} onUpgrade={id => {
      const details = selectionParts(suggestion)
      const next = selectionKey(id, details.choice, details)
      setCart(current => upgradeSelection(current, suggestion, next))
      setSuggestion(id === 'pav-bhaji-tava-pulao' ? next : null)
    }} />}
    <dialog ref={dialog} className="drawer-backdrop preview-cart-dialog" aria-labelledby="cart-heading" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      <div className="cart-drawer"><div className="drawer-heading"><div><p className="eyebrow">PREVIEW ONLY</p><h2 id="cart-heading">Your cart</h2></div><button className="close-button" type="button" onClick={() => dialog.current?.close()} aria-label="Close cart">×</button></div>
        {!count ? <div className="empty-cart"><Icon name="cart" /><p>Your cart is empty.</p></div> : <div className="cart-lines">{Object.entries(cart).map(([key, quantity]) => {
          const { id, choice, swaminarayan, instructions } = selectionParts(key)
          const item = items.find(item => item.id === id)!
          return <CartLine key={key} item={{ ...item, name: choice ? `${item.name} · ${choice}` : item.name }} quantity={quantity} swaminarayan={swaminarayan} instructions={instructions} orderingEnabled onAdd={() => id === 'pop' ? add(id) : setCart(current => changePreviewQuantity(current, key, 1))} onRemove={() => setCart(current => changePreviewQuantity(current, key, -1))} />
        })}</div>}
        <div className="cart-total"><span>Subtotal (CAD, before tax)</span><strong>${(subtotal / 100).toFixed(2)}</strong></div>
        <p className="preview-cart-note">This cart is for reviewing your selections. Online checkout is not available. No order or payment is submitted. Special instructions stay only in this browser.</p>
        <button className="button-primary" type="button" onClick={() => dialog.current?.close()}>Continue browsing</button>
      </div>
    </dialog>
  </div>
}
