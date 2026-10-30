import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Compile the real React components with the already-installed TypeScript compiler.
const parent = resolve('node_modules/.tmp')
await mkdir(parent, { recursive: true })
const directory = await mkdtemp(join(parent, 'tmc-home-test-'))
after(() => rm(directory, { recursive: true, force: true }))
for (const name of ['Icon', 'HomePage', 'AboutPage', 'PickupAvailability', 'pickupOrderingState', 'menuPresentation', 'StorefrontHeader', 'CategoryIcon', 'Testimonials', 'heroSlider', 'CartLine', 'previewCart', 'menuChoices', 'MenuQuantity', 'MenuSuggestions', 'menuAddons', 'KitchenLineOptions']) {
  const source = await readFile(resolve(`src/${name}.${['pickupOrderingState', 'menuPresentation', 'heroSlider', 'previewCart', 'menuChoices', 'menuAddons'].includes(name)?'ts':'tsx'}`), 'utf8')
  const result = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 },
  }).outputText.replace("'./Icon'", "'./Icon.mjs'").replace('"./Icon"', '"./Icon.mjs"').replaceAll("'./pickupOrderingState'", "'./pickupOrderingState.mjs'").replaceAll("'./menuPresentation'", "'./menuPresentation.mjs'").replaceAll("'./CategoryIcon'", "'./CategoryIcon.mjs'").replaceAll("'./Testimonials'", "'./Testimonials.mjs'").replaceAll("'./heroSlider'", "'./heroSlider.mjs'").replaceAll("'./previewCart'", "'./previewCart.mjs'").replaceAll("'./menuChoices.ts'", "'./menuChoices.mjs'").replaceAll("'./menuAddons.ts'", "'./menuAddons.mjs'").replaceAll("'./previewCart.ts'", "'./previewCart.mjs'").replace(/import ['"]\.\/[^'"]+\.css['"];?\n/g, '')
  await writeFile(join(directory, `${name}.mjs`), result)
}
const {PickupOrderingNotice}=await import(pathToFileURL(join(directory,'PickupAvailability.mjs')))
const { KitchenLineOptions } = await import(pathToFileURL(join(directory, 'KitchenLineOptions.mjs')))
const { ChoiceDialog } = await import(pathToFileURL(join(directory, 'MenuSuggestions.mjs')))
const { MenuQuantity } = await import(pathToFileURL(join(directory, 'MenuQuantity.mjs')))
const { CartLine } = await import(pathToFileURL(join(directory, 'CartLine.mjs')))
const { AboutPage } = await import(pathToFileURL(join(directory, 'AboutPage.mjs')))
const { HomePage, PickupDetails } = await import(pathToFileURL(join(directory, 'HomePage.mjs')))
const { StorefrontHeader } = await import(pathToFileURL(join(directory, 'StorefrontHeader.mjs')))

test('Owner header UI: exact navigation, no pickup badge, and direct external restaurant delivery links', () => {
  const html = renderToStaticMarkup(createElement(StorefrontHeader, { view: 'menu' }))
  const nav = html.match(/<nav[^>]*>(.*?)<\/nav>/)[1]
  assert.deepEqual([...nav.matchAll(/<a[^>]*>([^<]+)<\/a>/g)].map(match => match[1]), ['Home', 'Menu', 'About Us', 'Track Order', 'Visit Us'])
  assert.ok(nav.includes('href="#menu" aria-current="page"'))
  assert.ok(!html.includes('STORE PICKUP ONLY'))
  assert.ok(!html.includes('No Delivery Available'))
  assert.ok(html.includes('<summary>Order Delivery'))
  assert.ok(html.includes('Order Pickup'))
  assert.ok(!html.includes('↗'))
  assert.ok(html.indexOf('class="nav-toggle"') > html.indexOf('class="delivery-dropdown"'))
  assert.ok(html.includes('class="nav-toggle"'))
  assert.ok(html.includes('aria-expanded="false" aria-controls="site-navigation"'))
  for (const name of ['doordash', 'uber-eats', 'skip']) assert.ok(html.includes(`src="/images/delivery/${name}.png" alt="" width="32" height="32"`))
  for (const url of [
    'https://www.doordash.com/en-CA/store/the-masala-coder-tmc-mississauga-35306389/',
    'https://www.ubereats.com/ca/store/the-masala-coder/3ZQLEtGMVoy5K-chKgMmtQ',
    'https://skipthedishes.com/the-masala-coder',
  ]) assert.ok(html.includes(`href="${url}" target="_blank" rel="noopener noreferrer"`))
})

test('Public client preview: requested navigation works without exposing pickup APIs, payments or kitchen', async () => {
  const html = await readFile('client-menu-preview/dist/index.html', 'utf8')
  for (const page of ['home', 'menu', 'about', 'track']) assert.ok(html.includes(`data-page="${page}"`))
  for (const disallowed of ['class="pickup-strip"', 'STORE PICKUP ONLY', 'No Delivery Available', '/api/', '#kitchen', 'sk_test_', 'whsec_']) assert.ok(!html.includes(disallowed), disallowed)
  assert.equal((html.match(/class="menu-card"/g) ?? []).length, 44)
  assert.ok(html.includes('Order tracking is not available on this menu preview.'))
  assert.ok(!html.includes('Local testing only. Sandbox checkout uses test cards'))
  assert.ok(!html.includes('class="review-note"'))
  assert.ok(!html.includes('Browse Categories'))
  assert.ok(html.includes('drawer-backdrop preview-cart-dialog'))
  assert.ok(html.includes('No order or payment is submitted.'))
  const source = await readFile('src/App.tsx', 'utf8')
  assert.ok(!source.includes('className="preview-banner'))
})

// Read the actual menu literals without importing App or requiring browser globals.
const app = ts.createSourceFile('App.tsx', await readFile('src/App.tsx', 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
let items
for (const statement of app.statements) {
  if (!ts.isVariableStatement(statement)) continue
  for (const declaration of statement.declarationList.declarations) {
    if (declaration.name.getText(app) !== 'menuItems') continue
    items = declaration.initializer.elements.map((item) => Object.fromEntries(item.properties.map((property) => [
      property.name.getText(app), ts.isNumericLiteral(property.initializer) ? Number(property.initializer.text) : property.initializer.text,
    ])))
  }
}
const categories = ['All items', 'Snacks', 'Burgers & fries', 'Indo Chinese', 'Combos', 'Drinks', 'Extras']

test('FR-010/012: menu changes cannot crash homepage or show missing item prices and add controls', () => {
  for (const remaining of [[], items.filter(item => !['samosa-two', 'peri-peri-fries', 'paneer-royal'].includes(item.id))]) {
    const html = renderToStaticMarkup(createElement(HomePage, { items: remaining, categories: [...categories, 'Seasonal'], orderingEnabled: true, onBrowse() {}, onAdd() {} }))
    assert.ok(html.includes('Seasonal'))
    assert.ok(!html.includes('Add a Side:'))
    assert.ok(!html.includes('Samosa · 2 pieces'))
    assert.ok(!html.includes('Add Paneer Royal Burger to cart'))
    assert.ok(!html.includes('undefined'))
    assert.ok(!html.includes('NaN'))
  }
})

test('FR-010: homepage uses the existing menu prices, including the supplied samosa price', () => {
  assert.equal(items.length, 44)
  assert.equal(items.find(item => item.id === 'fried-rice').name, 'Veg Schezwan Rice')
  assert.ok(!items.some(item => item.id === 'chinese-bhel'))
  const html = renderToStaticMarkup(createElement(HomePage, { items, categories, onBrowse() {}, onAdd() {} }))
  for (const id of ['samosa-two', 'paneer-royal', 'spicy-paneer-royal', 'veggie-burger', 'pav-bhaji']) {
    const item = items.find((entry) => entry.id === id)
    assert.ok(html.includes(item.name))
    assert.ok(html.includes(`$${item.price.toFixed(2)}`))
  }
  assert.equal((html.match(/class="category-tile"/g) ?? []).length, 6)
  assert.ok(!html.includes('Menu preview only; online ordering is not yet available.'))
  assert.ok(!html.includes('Browse Categories'))
  assert.ok(html.includes('Our hand-folded samosas'))
  assert.ok(!html.includes('Add a Side:'))
  assert.ok(!html.includes('Pause slideshow'))
  assert.ok(html.includes('Previous food'))
  assert.ok(html.includes('Next food'))
  assert.ok(html.includes('What Our Guests Say'))
  assert.ok(html.includes('Kinnari'))
  assert.ok(html.includes('Review Slot'))
  assert.ok(!html.includes('Verified Pickup'))
  assert.ok(!html.includes('Gujarati Tiffin'))
  assert.ok(html.includes('/images/categories/snacks.svg'))
  for (const icon of ['burgers', 'indo-chinese', 'combos', 'drinks', 'extras']) assert.ok(html.includes(`/images/categories/${icon}.svg`))
  assert.ok(html.includes('data-cart-add="samosa-two"'))
  assert.ok(html.includes('data-cart-add="vada-pav-one"'))
  assert.ok(html.includes('data-cart-add="pav-bhaji"'))
  assert.equal((html.match(/class="hero-slide"/g) ?? []).length, 3)
  for (const photo of ['samosa', 'paneer-royal-burger', 'spicy-paneer-burger', 'viggie-burger', 'pau-bhaji']) {
    assert.ok(html.includes(`/images/menu/${photo}.webp`))
  }
  assert.ok(!html.includes('Design image'))
  assert.ok(!html.includes('stitch.jpg'))
})

test('FR-005, FR-021, NFR-007: pickup details disclose preview status and retain correct contact and hours', () => {
  const html = renderToStaticMarkup(createElement(PickupDetails, { onBrowse() {} }))
  for (const text of ['No payment is taken', 'no order is sent to the kitchen', '1725 Matheson Blvd Unit #3', '(647) 876-8813', 'America/Toronto', 'Pickup availability is managed by the kitchen.']) assert.ok(html.includes(text))
  assert.ok(!html.includes('curbside'))
})


test('About Us: menu and location links retain pickup-only preview boundaries', () => {
  const html = renderToStaticMarkup(createElement(AboutPage, { onBrowse() {} }))
  for (const text of ['About TMC', 'href="#menu"', 'href="#visit"', 'href="tel:+16478768813"', '1725 Matheson Blvd Unit #3', 'Online checkout is not enabled', 'no orders or payments are taken']) assert.ok(html.includes(text))
  assert.equal((html.match(/<h1/g) ?? []).length, 1)
  assert.ok(html.includes('/images/menu/paneer-royal-burger.webp'))
  assert.ok(!html.includes('stitch-placeholder'))
  assert.ok(!html.includes('Jain'))
  assert.ok(!html.includes('curbside'))
})


test('FR-014: closed homepage keeps menu browsing but disables every featured/quick-add button',()=>{
  const html=renderToStaticMarkup(createElement(HomePage,{items,categories,orderingEnabled:false,pickupLabel:'Kitchen is closed',onBrowse(){},onAdd(){}}))
  assert.ok(html.includes('Kitchen is closed'))
  assert.equal((html.match(/<button[^>]*disabled/g)||[]).length,7)
  assert.ok(html.includes('Browse Pickup Menu'))
  const open=renderToStaticMarkup(createElement(HomePage,{items,categories,orderingEnabled:true,onBrowse(){},onAdd(){}}))
  assert.equal((open.match(/<button[^>]*disabled/g)||[]).length,0)
})

test('NFR-006/007: customer notice distinguishes connectivity failure from manual offline',()=>{
  const online={testMode:true,orderingPaused:false,kitchenConnected:false,acceptingAsap:true,stripeConfigured:true,prepMinutes:30}
  for(const status of [null,online]){
    const html=renderToStaticMarkup(createElement(PickupOrderingNotice,{status}))
    assert.ok(html.includes('Pickup ordering temporarily unavailable'))
    assert.ok(!html.includes('Kitchen is closed'))
    assert.ok(html.includes('href="#track"'))
  }
  const closed=renderToStaticMarkup(createElement(PickupOrderingNotice,{status:{...online,orderingPaused:true}}))
  assert.ok(closed.includes('Kitchen is closed'))
})

test('FR-010/014: cart shows the matching photo and cent-accurate quantity total while offline only blocks increases', () => {
  const item = items.find(item => item.id === 'samosa-two')
  const html = renderToStaticMarkup(createElement(CartLine, { item, quantity: 2, orderingEnabled: false, onAdd() {}, onRemove() {} }))
  assert.ok(html.includes('src="/images/menu/samosa.webp"'))
  assert.ok(html.includes('alt="Samosa · 2 pieces"'))
  assert.ok(html.includes('$6.98'))
  assert.equal((html.match(/<button[^>]*disabled/g) ?? []).length, 1)
  assert.ok(html.includes('Remove one Samosa · 2 pieces'))
})


test('FR-010: menu quantity is visible in place with removal available offline and increases blocked', () => {
  const html = renderToStaticMarkup(createElement(MenuQuantity, { name: 'Dabeli', quantity: 2, enabled: false, closed: false, onAdd() {}, onRemove() {} }))
  assert.ok(html.includes('<b>2</b> in cart'))
  assert.ok(html.includes('Remove one Dabeli'))
  assert.equal((html.match(/<button[^>]*disabled/g) ?? []).length, 1)
  const empty = renderToStaticMarkup(createElement(MenuQuantity, { name: 'Dabeli', quantity: 0, enabled: true, closed: false, onAdd() {}, onRemove() {} }))
  assert.ok(empty.includes('Add to cart'))
  assert.ok(!empty.includes('preview'))
})


test('FR-010: optional groups display the confirmed prices with no choices preselected', () => {
  const html = renderToStaticMarkup(createElement(ChoiceDialog, { item: items.find(item => item.id === 'pav-bhaji'), items, enabled: true, onClose() {}, onConfirm() {} }))
  for (const text of ['Extra', 'Preparation Addition', 'Recommended Beverages', 'Select up to 3', 'Amul Cheese', 'Extra Butter Bun', 'Garlic Chutney', 'Diet Coke', 'Coke Classic', 'Fanta', 'Masala Chai']) assert.ok(html.includes(text), text)
  assert.ok(html.includes('Add to cart · $7.49'))
  assert.ok(!html.includes('checked=""'))
  assert.ok(!html.includes('3.99'))
  assert.ok(html.includes('extras and drinks are added as separate cart items'))
})


test('FR-010: samosa dietary option is highlighted without spice choices; instructions display as escaped kitchen text', () => {
  const props = { items, enabled: true, onClose() {}, onConfirm() {} }
  for (const item of items.filter(item => /puff|samosa/i.test(item.name))) {
    const html = renderToStaticMarkup(createElement(ChoiceDialog, { ...props, item }))
    assert.ok(!html.includes('Choose your spice level'), item.id)
    assert.ok(html.includes('Special instructions'), item.id)
    assert.ok(html.includes('maxLength="300"'), item.id)
  }
  const samosa = renderToStaticMarkup(createElement(ChoiceDialog, { ...props, item: items.find(item => item.id === 'samosa-two') }))
  assert.ok(samosa.includes('Swaminarayan available'))
  assert.ok(samosa.includes('Prepare Swaminarayan'))
  const kitchen = renderToStaticMarkup(createElement(KitchenLineOptions, { json: JSON.stringify(['Swaminarayan', 'Special instructions: <script>alert(1)</script>']) }))
  assert.ok(kitchen.includes('class="swaminarayan-badge"'))
  assert.ok(kitchen.includes('&lt;script&gt;'))
  assert.ok(!kitchen.includes('<script>'))
  assert.ok(renderToStaticMarkup(createElement(KitchenLineOptions, { json: 'bad json' })).includes('Preparation details unavailable'))
})


test('FR-010: Pop cart controls clearly offer another flavour and block additions offline', () => {
  const props = { item: { id: 'pop', name: 'Pop · Diet Coke', price: 1.49 }, quantity: 2, orderingEnabled: true, onAdd() {}, onRemove() {} }
  const html = renderToStaticMarkup(createElement(CartLine, props))
  assert.ok(html.includes('Choose another Pop flavour'))
  assert.ok(html.includes('Add another flavour'))
  assert.ok(!html.includes('Add one Pop · Diet Coke'))
  const offline = renderToStaticMarkup(createElement(CartLine, { ...props, orderingEnabled: false }))
  assert.equal((offline.match(/<button[^>]*disabled/g) ?? []).length, 2)
})
