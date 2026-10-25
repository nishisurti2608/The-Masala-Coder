const cards = [...document.querySelectorAll('.menu-card')]
const buttons = [...document.querySelectorAll('button[data-category]')]
const search = document.querySelector('#search')
let category = 'All items'
function filter() {
  const term = search.value.trim().toLowerCase()
  let count = 0
  for (const card of cards) {
    card.hidden = !(category === 'All items' || card.dataset.category === category) || !card.dataset.name.includes(term)
    if (!card.hidden) count++
  }
  document.querySelector('.menu-count').textContent = count + ' ' + (count === 1 ? 'item' : 'items')
  document.querySelector('.no-results').hidden = count > 0
  for (const button of buttons) {
    const active = button.dataset.category === category
    button.setAttribute('aria-pressed', String(active))
    button.classList.toggle('category-active', active)
  }
}
for (const button of buttons) button.addEventListener('click', () => { category = button.dataset.category; filter() })
search.addEventListener('input', filter)
function navigate() {
  const hash = location.hash || '#home'
  const page = ['#menu', '#about', '#track'].includes(hash) ? hash.slice(1) : 'home'
  for (const element of document.querySelectorAll('[data-page]')) element.hidden = element.dataset.page !== page
  for (const link of document.querySelectorAll('.main-nav a')) {
    if (link.getAttribute('href') === hash) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  document.title = 'TMC | ' + ({ home: 'Home', menu: 'Menu', about: 'About Us', track: 'Track Order' }[page])
  const target = document.getElementById(hash.slice(1)) || document.querySelector('[data-page="' + page + '"]')
  target?.scrollIntoView({ block: 'start' })
}
window.addEventListener('hashchange', navigate)
document.addEventListener('click', event => {
  const tile = event.target.closest('.category-tile')
  if (tile) { category = tile.querySelector('h3').textContent; search.value = ''; filter() }
  const dropdown = document.querySelector('.delivery-dropdown')
  if (!dropdown.contains(event.target) || event.target.closest('.delivery-options a')) dropdown.open = false
})
document.addEventListener('keydown', event => { if (event.key === 'Escape') { const dropdown = document.querySelector('.delivery-dropdown'); if (dropdown.open) { dropdown.open = false; dropdown.querySelector('summary').focus() } } })
navigate()
