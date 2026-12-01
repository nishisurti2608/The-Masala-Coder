import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { test } from 'node:test'
import { readMenuSnapshot } from '../scripts/menu-snapshot.mjs'

test('FR-010/012: public preview includes every current approved menu item, price and photo', async () => {
  const html = await readFile('client-menu-preview/dist/index.html', 'utf8')
  const items = JSON.parse(html.match(/<script id="menu-data" type="application\/json">(.*?)<\/script>/s)[1])
  assert.deepEqual(items, await readMenuSnapshot())
  assert.equal(items.find(item => item.id === 'garlic-chutney').price, 1)
  assert.equal(items.find(item => item.id === 'spicy-dip').price, 1.49)
  assert.equal(items.find(item => item.id === 'cheddar-cheese-slice').price, 0.99)
  assert.equal(items.find(item => item.id === 'cheddar-cheese-slice').category, 'Burgers & fries')
  assert.equal(items.find(item => item.id === 'spicy-dip').category, 'Extras')
  assert.equal(items.find(item => item.id === 'butter-bun').price, 1)
  for (const path of new Set([...html.matchAll(/(?:src|href)="(\/images\/[^"?]+)"/g)].map(match => match[1]))) await access(`client-menu-preview/dist${path}`)
  assert.ok(html.includes('Indo Chinese'))
  assert.ok(html.includes('Swaminarayan Available'))
})

test('NFR-007: public artifact has no ordering APIs, server credentials, tracking access or browser network clients', async () => {
  const html = await readFile('client-menu-preview/dist/index.html', 'utf8')
  const bundle = await readFile('client-menu-preview/dist/menu.js', 'utf8')
  for (const content of [html, bundle]) assert.doesNotMatch(content, /\/api\/|sk_(?:test|live)_|whsec_|mongodb(?:\+srv)?:|#kitchen|#payment|STRIPE_SECRET|MONGODB_URI|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/)
  assert.doesNotMatch(bundle, /process\.env/)
  // Check rendered content separately from embedded menu JSON.
  const markup = html.split('<script id="menu-data"')[0]
  assert.match(markup, /<title>TMC \| Menu<\/title>/)
  assert.match(markup, /Menu categories/)
  assert.match(markup, /Search dishes/)
  assert.equal((markup.match(/class="dish"/g) ?? []).length, 47)
  assert.doesNotMatch(markup, /Pickup|Track Order|Your cart|HomePage|About Us|delivery|tel:|<dialog|quantity|Add to cart/i)
  for (const text of ['Choose your spice level', 'Choose your pop', 'Special instructions', 'Add another flavour', 'Make it 2 pieces']) assert.ok(!bundle.includes(text), text)
})

test('Burger category includes both new extras; Spicy Dip remains available in Extras', async () => {
  const html = await readFile('client-menu-preview/dist/index.html', 'utf8')
  const sections = [...html.matchAll(/<section class="menu-category"[^>]*>(.*?)<\/section>/gs)].map(match => match[1])
  const burger = sections.find(section => section.includes('>Burgers &amp; fries</h2>'))
  const extras = sections.find(section => section.includes('>Extras</h2>'))
  for (const name of ['Spicy Dip', 'Cheddar Cheese Slice']) assert.ok(burger.includes(`<h3>${name}</h3>`), name)
  assert.ok(extras.includes('<h3>Spicy Dip</h3>'))
  assert.ok(burger.replaceAll('<!-- -->', '').includes('$0.99'))
  const { appearsInCategory } = await import('../src/menuPresentation.ts')
  const dip = { id: 'spicy-dip', category: 'Extras' }
  assert.equal(appearsInCategory(dip, 'Burgers & fries'), true)
  assert.equal(appearsInCategory(dip, 'Extras'), true)
  assert.equal(appearsInCategory(dip, 'Drinks'), false)
})

test('Chole Samosa Chaat stays on the menu without a Swaminarayan claim', async () => {
  const html = await readFile('client-menu-preview/dist/index.html', 'utf8')
  const articles = [...html.matchAll(/<article class="dish"[^>]*>(.*?)<\/article>/gs)].map(match => match[1])
  const chole = articles.find(article => article.includes('<h3>Chole Samosa Chaat</h3>'))
  assert.ok(chole, 'Dish is retained')
  assert.ok(!chole.includes('Swaminarayan'))
  const samosa = articles.find(article => article.includes('<h3>Samosa Chaat</h3>'))
  assert.ok(samosa.includes('Swaminarayan Available'))
})
