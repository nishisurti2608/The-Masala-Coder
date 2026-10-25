// FR-010/012 and owner UI request: publish storefront presentation with no API or payment code.
import { readFile, writeFile, copyFile, mkdtemp, mkdir, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readMenuSnapshot } from './menu-snapshot.mjs'

const output = resolve('client-menu-preview/dist')
await mkdir('node_modules/.tmp', { recursive: true })
const temporary = await mkdtemp(resolve('node_modules/.tmp/tmc-preview-'))
try {
  for (const name of ['Icon', 'HomePage', 'AboutPage', 'menuPresentation', 'StorefrontHeader']) {
    const source = await readFile(`src/${name}.${name === 'menuPresentation' ? 'ts' : 'tsx'}`, 'utf8')
    const result = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText
      .replace(/from (['"])\.\/(Icon|menuPresentation)\1/g, 'from \'./$2.mjs\'')
      .replace(/import ['"]\.\/[^'"]+\.css['"];?\n/g, '')
    await writeFile(join(temporary, `${name}.mjs`), result)
  }
  const { HomePage } = await import(pathToFileURL(join(temporary, 'HomePage.mjs')))
  const { AboutPage } = await import(pathToFileURL(join(temporary, 'AboutPage.mjs')))
  const { StorefrontHeader } = await import(pathToFileURL(join(temporary, 'StorefrontHeader.mjs')))
  const { menuPhoto } = await import(pathToFileURL(join(temporary, 'menuPresentation.mjs')))
  const items = await readMenuSnapshot()
  const categories = ['All items', ...new Set(items.map(item => item.category))]
  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const render = (component, props) => renderToStaticMarkup(createElement(component, props))
  const noop = () => {}
  const header = render(StorefrontHeader, { view: 'home' })
  const home = render(HomePage, { items, categories, onBrowse: noop, onAdd: noop, orderingEnabled: false, pickupLabel: 'Browse the TMC menu' })
  const about = render(AboutPage, { onBrowse: noop })
  const cards = items.map(item => `<article class="menu-card" data-name="${escape(item.name.toLowerCase())}" data-category="${escape(item.category)}"><div class="menu-photo"><img src="${menuPhoto(item)}" alt="${escape(item.name)}" width="1000" height="1000" loading="lazy"><span class="category-label">${escape(item.category)}</span></div><div class="menu-card-body"><div class="item-title-row"><h2>${escape(item.name)}</h2><strong>$${item.price.toFixed(2)}</strong></div><p class="item-note">${item.category === 'Extras' ? 'Optional menu extra' : item.category === 'Combos' ? 'TMC combo' : 'Pickup menu'}</p></div></article>`).join('')
  const menu = `<section data-page="menu" class="menu-section content-width" id="menu" hidden><div class="section-heading"><div><p class="eyebrow">FROM OUR KITCHEN</p><h1>Menu</h1></div><p class="menu-subtitle">Prices in CAD, before tax.</p></div><div class="menu-tools"><div class="category-tabs" role="group" aria-label="Filter menu by category">${categories.map((category, i) => `<button type="button" data-category="${escape(category)}" aria-pressed="${i === 0}" class="${i === 0 ? 'category-active' : ''}">${escape(category)}</button>`).join('')}</div><label class="search-box"><input id="search" type="search" placeholder="Search menu" aria-label="Search menu"></label></div><div class="menu-count" role="status" aria-live="polite">${items.length} items</div><div class="menu-grid">${cards}</div><p class="no-results" hidden>No menu items match your search.</p></section>`
  let html = await readFile(`${output}/index.html`, 'utf8')
  const location = html.match(/<section class="location-section[\s\S]*?<\/section>/)?.[0]
  if (!location) throw new Error('Preview location content missing')
  html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="description" content="Explore TMC, our food menu and delivery options in Mississauga."><title>TMC | Home</title><link rel="icon" href="/images/tmc-logo.webp"><link rel="stylesheet" href="/styles.css"><script src="/menu.js" defer></script></head><body><div class="site-shell"><a class="skip-link" href="#main-content">Skip to content</a>${header}<main id="main-content"><section class="content-width review-note"><strong>Menu preview</strong><span>Online pickup ordering and tracking are not available on this preview.</span></section><div data-page="home" id="home">${home}</div>${menu}<div data-page="about" hidden>${about}</div><section data-page="track" id="track" class="content-width preview-tracking" hidden><p class="eyebrow">YOUR TMC ORDER</p><h1>Track Order</h1><p>Order tracking is not available on this menu preview.</p><p>For delivery orders, track your order through the service you used. For pickup questions, call <a href="tel:+16478768813">(647) 876-8813</a>.</p><a class="button-gold" href="#menu">Browse the Menu</a></section>${location}</main><footer class="site-footer content-width"><p>© 2026 TMC · Menu preview · Online pickup ordering unavailable</p></footer></div></body></html>`
  if (items.length !== 42 || html.includes('Chinese Bhel') || html.includes('Veg Fried Rice') || !html.includes('Veg Schezwan Rice')) throw new Error('Menu content does not match approved corrections')
  if (/sk_test_|whsec_|mongodb\+srv:|\/api\/|#kitchen|#payment|STORE PICKUP ONLY|No Delivery Available|class="pickup-strip"/.test(html)) throw new Error('Public preview boundary failed')
  await writeFile(`${output}/index.html`, html)
  const additionalCSS = `\n[hidden]{display:none!important}.review-note{display:flex;gap:12px;align-items:center;padding-block:20px;color:#696961;font-size:13px}.review-note strong{text-transform:uppercase;color:#111;white-space:nowrap}.item-title-row h2{font-size:19px;line-height:1.35;letter-spacing:0}.preview-location{display:grid;grid-template-columns:1fr 1fr;gap:32px;padding:32px;background:#fff;border:1px solid #e6e3da;border-radius:14px}.preview-location p,.preview-tracking p{font-size:14px;line-height:1.8}.preview-location a{color:#c82028}.preview-tracking{padding-block:48px;min-height:350px}.site-footer p{font-size:12px;color:#696961}@media(max-width:700px){.review-note{align-items:start;flex-direction:column;gap:8px}.preview-location{grid-template-columns:1fr}.item-title-row h2{font-size:17px}}`
  await writeFile(`${output}/styles.css`, `${await readFile('src/index.css', 'utf8')}\n${await readFile('src/App.css', 'utf8')}\n${await readFile('src/AboutPage.css', 'utf8')}\n${additionalCSS}`)
  await copyFile('public/images/tmc-logo.webp', `${output}/images/tmc-logo.webp`)
  await mkdir(`${output}/images/delivery`, { recursive: true })
  for (const name of ['doordash', 'uber-eats', 'skip']) await copyFile(`public/images/delivery/${name}.png`, `${output}/images/delivery/${name}.png`)
  for (const item of items) await copyFile(`public${menuPhoto(item)}`, `${output}${menuPhoto(item)}`)
  console.log(`Built public preview with ${items.length} menu photos and shared storefront header.`)
} finally {
  await rm(temporary, { recursive: true, force: true })
}
