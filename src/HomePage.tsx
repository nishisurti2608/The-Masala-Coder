import { Icon } from './Icon'
import { menuPhoto } from './menuPresentation'

type HomeItem = { id: string; name: string; category: string; price: number; image?: string }
type HomePageProps = {
  orderingEnabled?: boolean
  pickupLabel?: string
  items: readonly HomeItem[]
  categories: readonly string[]
  onBrowse: (category?: string) => void
  onAdd: (id: string) => void
}

const categoryDetails: Record<string, { icon: 'snack' | 'burger' | 'bowl' | 'combo' | 'cup' | 'extras'; copy: string }> = {
  Snacks: { icon: 'snack', copy: 'Vada Pav, samosas & chaat' },
  'Burgers & fries': { icon: 'burger', copy: 'Paneer, veggie burgers & fries' },
  Chinese: { icon: 'bowl', copy: 'Noodles, fried rice & more' },
  Combos: { icon: 'combo', copy: 'Explore our TMC combos' },
  Drinks: { icon: 'cup', copy: 'Tea, pop & cold drinks' },
  Extras: { icon: 'extras', copy: 'Cheese, chutney, naan & more' },
}

export function HomePage({ items, categories, onBrowse, onAdd, orderingEnabled=false, pickupLabel='Pickup ordering temporarily unavailable' }: HomePageProps) {
  const featured = ['paneer-royal', 'spicy-paneer-royal', 'veggie-burger', 'pav-bhaji']
    .map((id) => items.find((item) => item.id === id))
    .filter((item): item is HomeItem => item !== undefined)
  const samosa = items.find((item) => item.id === 'samosa-two')
  const fries = items.find((item) => item.id === 'peri-peri-fries')

  return <>
    <section className="home-hero content-width" aria-labelledby="home-heading">
      <div className="hero-copy">
        <p className="kitchen-label"><Icon name="flame" /> MISSISSAUGA KITCHEN · STORE PICKUP</p>
        <h1 id="home-heading">Authentic Indian Street Flavours, <span>Fresh for Pickup.</span></h1>
        <p className="hero-description">Street bites, hearty burgers, and regional favourites. Explore the TMC menu and find your next pickup favourite.</p>
        <div className="hero-actions">
          <a className="button-primary" href="#menu" onClick={() => onBrowse()}>Browse Pickup Menu <Icon name="arrow" /></a>
          <a className="button-gold" href="#categories"><Icon name="book" /> Browse Categories</a>
        </div>
        <div className="hero-perks">
          <span><Icon name="pin" /> Mississauga pickup</span>
          <span><Icon name="bag" /> Your TMC favourites</span>
          <span><Icon name="clock" /> {pickupLabel}</span>
        </div>
        <p className="preview-fineprint">*Planned pickup estimate. Menu preview only; online ordering is not yet available.</p>
      </div>
      <div className="hero-visual">
        <img src={menuPhoto({ id: 'samosa-two' })} alt="TMC samosas with chutneys" fetchPriority="high" />
        <span className="photo-badge"><span /> A TASTE OF THE STREET</span>
        {samosa && <div className="hero-photo-caption"><div><small>FROM THE SNACKS MENU</small><strong>{samosa.name}</strong></div><span>${samosa.price.toFixed(2)}</span></div>}
        <span className="photo-disclaimer">Serving may vary</span>
      </div>
    </section>

    <section className="featured-section" aria-labelledby="featured-heading">
      <div className="content-width">
        <div className="section-heading"><div><p className="eyebrow">DISCOVER TMC</p><h2 id="featured-heading">Featured Favourites</h2></div><a className="text-link" href="#menu" onClick={() => onBrowse()}>View Full Pickup Menu <Icon name="arrow" /></a></div>
        <div className="featured-grid">
          {featured.map((item) => <article className="featured-card" key={item.id}>
            <div className="featured-photo"><img src={menuPhoto(item)} alt={item.name} loading="lazy" /><span className="featured-tag">{item.category}</span></div>
            <div className="featured-body"><h3>{item.name}</h3><p>{item.category === 'Burgers & fries' ? 'Explore our burgers & fries menu.' : 'A favourite from our snacks menu.'}</p><span className="item-detail">TMC · Pickup menu</span><div className="featured-price"><strong>${item.price.toFixed(2)}</strong><button className="button-primary" type="button" disabled={!orderingEnabled} onClick={() => onAdd(item.id)} aria-label={`Add ${item.name} to preview cart`}><span aria-hidden="true">+</span> Add</button></div></div>
          </article>)}
        </div>
        {fries && <div className="quick-add"><span className="quick-icon"><Icon name="bowl" /></span><div><h3>Add a Side: {fries.name}</h3><p>A little extra for your pickup cart.</p></div><strong>${fries.price.toFixed(2)}</strong><button type="button" className="button-dark" disabled={!orderingEnabled} onClick={() => onAdd(fries.id)} aria-label={`Add ${fries.name} to preview cart`}>+ Quick Add</button></div>}
      </div>
    </section>

    <section className="category-section content-width" id="categories" aria-labelledby="categories-heading">
      <div className="center-heading"><p className="eyebrow">CURATED MENU</p><h2 id="categories-heading">Explore Menu by Category</h2><p>Find your favourites, from street snacks to something on the side.</p></div>
      <div className="category-grid">{categories.filter((name) => name !== 'All items').map((name) => <a key={name} href="#menu" className="category-tile" onClick={() => onBrowse(name)}><span className="tile-icon"><Icon name={categoryDetails[name]?.icon ?? 'snack'} /></span><div><h3>{name}</h3><p>{categoryDetails[name]?.copy ?? 'Explore the pickup menu'}</p></div><Icon name="arrow" /></a>)}</div>
    </section>
  </>
}

export function PickupDetails({ onBrowse }: { onBrowse: () => void }) {
  return <section className="location-section content-width" id="visit" aria-labelledby="location-heading">
    <div className="location-panel">
      <div className="location-main"><p className="dark-label"><Icon name="bag" /> KITCHEN PICKUP COUNTER</p><h2 id="location-heading">Pickup &amp; Location Details</h2><p className="location-intro">Find us in Mississauga. Have a question about the menu or your pickup? Give the restaurant a call.</p>
        <div className="contact-grid">
          <div className="info-card"><h3><Icon name="pin" /> Kitchen Address</h3><p>1725 Matheson Blvd Unit #3<br />Mississauga, ON L4W 1Z1</p><a className="text-link" href="https://www.google.com/maps/search/?api=1&query=1725+Matheson+Blvd+Unit+3+Mississauga+ON+L4W+1Z1" target="_blank" rel="noreferrer">Get Directions ↗</a></div>
          <div className="info-card"><h3><Icon name="phone" /> Direct Line</h3><p>Questions about menu items or pickup:</p><a className="contact-phone" href="tel:+16478768813">(647) 876-8813</a></div>
        </div>
        <div className="info-card operating-hours"><h3><Icon name="clock" /> Operating Hours</h3><div className="hours-grid"><p><strong>Monday–Saturday</strong><span>10:00 a.m.–1:00 a.m.</span></p><p><strong>Sunday</strong><span>11:00 a.m.–1:00 a.m.</span></p></div><p className="hours-note">America/Toronto · Pickup availability is managed by the kitchen.</p></div>
      </div>
      <div className="location-side">
        <a className="address-visual" href="https://www.google.com/maps/search/?api=1&query=1725+Matheson+Blvd+Unit+3+Mississauga+ON+L4W+1Z1" target="_blank" rel="noreferrer" aria-label="View TMC pickup location on Google Maps"><div className="map-art" aria-hidden="true"><Icon name="pin" /></div><div className="map-caption"><div><small>TMC MISSISSAUGA</small><span>1725 Matheson Blvd Unit #3</span></div><span className="map-button"><Icon name="arrow" /></span></div></a>
        <div className="pickup-notice"><h3><Icon name="info" /> Important Pickup Notice</h3><strong>Pickup only · online ordering coming soon.</strong><p>This is a menu preview. No payment is taken and no order is sent to the kitchen. Please call for questions about pickup.</p></div>
        <a className="button-primary" href="#menu" onClick={onBrowse}><Icon name="bag" /> Explore the Pickup Menu</a>
      </div>
    </div>
  </section>
}
