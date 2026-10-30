import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { menuPhoto } from './menuPresentation'
import { CategoryIcon } from './CategoryIcon'
import { Testimonials } from './Testimonials'
import { startHeroRotation } from './heroSlider'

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
  'Indo Chinese': { icon: 'bowl', copy: 'Noodles, fried rice & more' },
  Combos: { icon: 'combo', copy: 'Explore our TMC combos' },
  Drinks: { icon: 'cup', copy: 'Tea, pop & cold drinks' },
  Extras: { icon: 'extras', copy: 'Cheese, chutney, naan & more' },
}

export function HomePage({ items, categories, onBrowse, onAdd, orderingEnabled=false, pickupLabel='Pickup ordering temporarily unavailable' }: HomePageProps) {
  const featured = ['paneer-royal', 'spicy-paneer-royal', 'veggie-burger', 'pav-bhaji']
    .map((id) => items.find((item) => item.id === id))
    .filter((item): item is HomeItem => item !== undefined)
  const slides = ['samosa-two', 'vada-pav-one', 'pav-bhaji'].map(id => items.find(item => item.id === id)).filter((item): item is HomeItem => !!item)
  const [slideIndex, setSlideIndex] = useState(0)
  const activeIndex = slideIndex % Math.max(slides.length, 1)
  const [interactionPaused, setInteractionPaused] = useState(false)
  useEffect(() => {
    if (slides.length < 2 || interactionPaused) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    return startHeroRotation(() => setSlideIndex(current => (current + 1) % slides.length), () => !document.hidden && !reducedMotion.matches)
  }, [slides.length, interactionPaused])

  return <>
    <section className="home-hero content-width" aria-labelledby="home-heading">
      <div className="hero-copy">
        <p className="kitchen-label"><Icon name="flame" /> MISSISSAUGA KITCHEN · STORE PICKUP</p>
        <h1 id="home-heading">Authentic Indian Street Flavours, <span>Fresh for Pickup.</span></h1>
        <p className="hero-description">Street bites, hearty burgers, and regional favourites. Explore the TMC menu and find your next pickup favourite.</p>
        <div className="hero-actions">
          <a className="button-primary" href="#menu" onClick={() => onBrowse()}>Browse Pickup Menu <Icon name="arrow" /></a>
        </div>
        <div className="hero-perks">
          <span><Icon name="pin" /> Mississauga pickup</span>
          <span><Icon name="bag" /> Your TMC favourites</span>
          <span><Icon name="clock" /> {pickupLabel}</span>
        </div>
      </div>
      {slides.length > 0 && <section className="hero-visual" aria-label="Street food favourites" aria-roledescription="carousel" onMouseEnter={() => setInteractionPaused(true)} onMouseLeave={() => setInteractionPaused(false)} onFocusCapture={() => setInteractionPaused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setInteractionPaused(false) }}>
        {slides.map((item, index) => <div className="hero-slide" data-slide={index} hidden={index !== activeIndex} key={item.id} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}: ${item.name}`}>
          <div className="hero-photo-frame"><span className="photo-badge"><span /> A TASTE OF THE STREET</span><button className="hero-photo-add" type="button" data-cart-add={item.id} disabled={!orderingEnabled} onClick={() => onAdd(item.id)} aria-label={`Add ${item.name} to cart`}><img src={menuPhoto(item)} alt={item.name} fetchPriority={index === 0 ? 'high' : undefined} loading={index === 0 ? 'eager' : 'lazy'} /><span>+ Add to cart</span></button></div>
          <div className="hero-photo-caption"><strong>{item.name}</strong><span>${item.price.toFixed(2)}</span></div>
          <p className="hero-item-description">{item.id === 'samosa-two' ? 'Our hand-folded samosas, deep-fried to golden perfection, broken over spiced potatoes and served with fresh sweet meethi (tamarind and dates) chutney.' : item.id === 'vada-pav-one' ? 'Discover Vada Pav from our street snacks menu.' : 'Enjoy Pav Bhaji from our street snacks menu.'}</p>
        </div>)}
        <div className="hero-slider-controls"><button type="button" data-slide-direction="-1" aria-label="Previous food" onClick={() => setSlideIndex((activeIndex + slides.length - 1) % slides.length)}>←</button><div className="hero-slider-dots">{slides.map((item, index) => <button type="button" key={item.id} data-slide-to={index} aria-label={`Show ${item.name}`} aria-pressed={index === activeIndex} onClick={() => setSlideIndex(index)} />)}</div><button type="button" data-slide-direction="1" aria-label="Next food" onClick={() => setSlideIndex((activeIndex + 1) % slides.length)}>→</button></div>
      </section>}

    </section>

    <section className="featured-section" aria-labelledby="featured-heading">
      <div className="content-width">
        <div className="section-heading"><div><p className="eyebrow">DISCOVER TMC</p><h2 id="featured-heading">Featured Favourites</h2></div><a className="text-link" href="#menu" onClick={() => onBrowse()}>View Full Pickup Menu <Icon name="arrow" /></a></div>
        <div className="featured-grid">
          {featured.map((item) => <article className="featured-card" key={item.id}>
            <div className="featured-photo"><img src={menuPhoto(item)} alt={item.name} loading="lazy" /><span className="featured-tag">{item.category}</span></div>
            <div className="featured-body"><h3>{item.name}</h3><p>{item.category === 'Burgers & fries' ? 'Explore our burgers & fries menu.' : 'A favourite from our snacks menu.'}</p><span className="item-detail">TMC · Pickup menu</span><div className="featured-price"><strong>${item.price.toFixed(2)}</strong><button className="button-primary" type="button" data-cart-add={item.id} disabled={!orderingEnabled} onClick={() => onAdd(item.id)} aria-label={`Add ${item.name} to cart`}><span aria-hidden="true">+</span> Add</button></div></div>
          </article>)}
        </div>
      </div>
    </section>

    <section className="category-section content-width" id="categories" aria-labelledby="categories-heading">
      <div className="center-heading"><p className="eyebrow">CURATED MENU</p><h2 id="categories-heading">Explore Menu by Category</h2><p>Find your favourites, from street snacks to something on the side.</p></div>
      <div className="category-grid">{categories.filter((name) => name !== 'All items').map((name) => <a key={name} href="#menu" className="category-tile" onClick={() => onBrowse(name)}><span className="tile-icon"><CategoryIcon category={name} /></span><div><h3>{name}</h3><p>{categoryDetails[name]?.copy ?? 'Explore the pickup menu'}</p></div><Icon name="arrow" /></a>)}</div>

    </section>
    <Testimonials />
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
