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
for (const name of ['Icon', 'HomePage', 'AboutPage', 'PickupAvailability', 'pickupOrderingState', 'menuPresentation', 'StorefrontHeader']) {
  const source = await readFile(resolve(`src/${name}.${['pickupOrderingState', 'menuPresentation'].includes(name)?'ts':'tsx'}`), 'utf8')
  const result = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 },
  }).outputText.replace("'./Icon'", "'./Icon.mjs'").replace('"./Icon"', '"./Icon.mjs"').replaceAll("'./pickupOrderingState'", "'./pickupOrderingState.mjs'").replaceAll("'./menuPresentation'", "'./menuPresentation.mjs'").replace(/import ['"]\.\/[^'"]+\.css['"];?\n/g, '')
  await writeFile(join(directory, `${name}.mjs`), result)
}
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
  assert.equal((html.match(/class="menu-card"/g) ?? []).length, 42)
  assert.ok(html.includes('Order tracking is not available on this menu preview.'))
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
const categories = ['All items', 'Snacks', 'Burgers & fries', 'Chinese', 'Combos', 'Drinks', 'Extras']

test('FR-010/012: menu changes cannot crash homepage or show missing item prices and add controls', () => {
  for (const remaining of [[], items.filter(item => !['samosa-two', 'peri-peri-fries', 'paneer-royal'].includes(item.id))]) {
    const html = renderToStaticMarkup(createElement(HomePage, { items: remaining, categories: [...categories, 'Seasonal'], orderingEnabled: true, onBrowse() {}, onAdd() {} }))
    assert.ok(html.includes('Seasonal'))
    assert.ok(!html.includes('Add a Side:'))
    assert.ok(!html.includes('Samosa · 2 pieces'))
    assert.ok(!html.includes('Add Paneer Royal Burger to preview cart'))
    assert.ok(!html.includes('undefined'))
    assert.ok(!html.includes('NaN'))
  }
})

test('FR-010: homepage uses the existing menu prices, including the supplied samosa price', () => {
  assert.equal(items.length, 42)
  assert.equal(items.find(item => item.id === 'fried-rice').name, 'Veg Schezwan Rice')
  assert.ok(!items.some(item => item.id === 'chinese-bhel'))
  const html = renderToStaticMarkup(createElement(HomePage, { items, categories, onBrowse() {}, onAdd() {} }))
  for (const id of ['samosa-two', 'paneer-royal', 'spicy-paneer-royal', 'veggie-burger', 'pav-bhaji', 'peri-peri-fries']) {
    const item = items.find((entry) => entry.id === id)
    assert.ok(html.includes(item.name))
    assert.ok(html.includes(`$${item.price.toFixed(2)}`))
  }
  assert.equal((html.match(/class="category-tile"/g) ?? []).length, 6)
  assert.ok(html.includes('Menu preview only; online ordering is not yet available.'))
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
  assert.equal((html.match(/<button[^>]*disabled/g)||[]).length,5)
  assert.ok(html.includes('Browse Pickup Menu'))
  const open=renderToStaticMarkup(createElement(HomePage,{items,categories,orderingEnabled:true,onBrowse(){},onAdd(){}}))
  assert.equal((open.match(/<button[^>]*disabled/g)||[]).length,0)
})

const {PickupOrderingNotice}=await import(pathToFileURL(join(directory,'PickupAvailability.mjs')))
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
