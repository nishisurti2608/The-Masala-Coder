// In-store menu: category browsing and photos, with no ordering controls.
import { useRef, useState } from 'react'
import { appearsInCategory, menuPhoto } from './menuPresentation'
import { allowsSwaminarayan } from './menuChoices'

type Item = { id: string; name: string; category: string; price: number; image?: string }

export function PublicPreview({ items }: { items: Item[] }) {
  const categories = [...new Set(items.map(item => item.category))]
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const query = search.trim().toLowerCase()
  const groups = categories.map(name => ({
    name,
    items: items.filter(item => appearsInCategory(item, name) && (category === 'All' || category === name) && item.name.toLowerCase().includes(query)),
  })).filter(group => group.items.length)

  return <div className="restaurant-menu">
    <a className="skip-link" href="#menu">Skip to menu</a>
    <header className="menu-brand"><img src="/images/tmc-logo.webp" alt="TMC — The Masala Coder" width="180" height="76" /><span>MENU</span></header>
    <nav className="menu-navigation" aria-label="Menu categories">
      <div className="category-tabs">{['All', ...categories].map(name => <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(name)}>{name}</button>)}</div>
    </nav>
    <main id="menu" className="menu-content">
      <div className="menu-heading"><h1>Our menu</h1><span>CAD · Prices Before Tax</span></div>
      <div className="menu-search">
        <label className="sr-only" htmlFor="menu-search">Search menu</label>
        <input ref={searchInput} id="menu-search" type="search" placeholder="Search dishes" value={search} onChange={event => setSearch(event.target.value)} />
        {search.length > 0 && <button className="search-clear" type="button" aria-label="Clear search" onClick={() => { setSearch(''); searchInput.current?.focus() }}><span aria-hidden="true">×</span></button>}
      </div>
      <p className="sr-only" role="status">{new Set(groups.flatMap(group => group.items.map(item => item.id))).size} menu items</p>
      {groups.map(group => <section className="menu-category" key={group.name} aria-labelledby={`category-${categories.indexOf(group.name)}`}>
        <h2 id={`category-${categories.indexOf(group.name)}`}>{group.name}</h2>
        <div className="dish-grid">{group.items.map(item => <article className="dish" key={item.id}>
          <div className="dish-photo"><img src={menuPhoto(item)} alt={item.name} width="640" height="640" loading="lazy" /></div>
          <div className="dish-details"><h3>{item.name}</h3><strong>${item.price.toFixed(2)}</strong>{allowsSwaminarayan(item.id) && <span className="swaminarayan-label">Swaminarayan Available</span>}</div>
        </article>)}</div>
      </section>)}
      {!groups.length && <p role="status" className="menu-empty">No dishes match your search.</p>}
    </main>
  </div>
}
