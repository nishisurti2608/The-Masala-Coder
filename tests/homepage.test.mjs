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
for (const name of ['Icon', 'HomePage', 'AboutPage']) {
  const source = await readFile(resolve(`src/${name}.tsx`), 'utf8')
  const result = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 },
  }).outputText.replace("'./Icon'", "'./Icon.mjs'").replace('"./Icon"', '"./Icon.mjs"').replace(/import ['"]\.\/[^'"]+\.css['"];?\n/g, '')
  await writeFile(join(directory, `${name}.mjs`), result)
}
const { AboutPage } = await import(pathToFileURL(join(directory, 'AboutPage.mjs')))
const { HomePage, PickupDetails } = await import(pathToFileURL(join(directory, 'HomePage.mjs')))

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

test('FR-010: homepage uses the existing menu prices, including the supplied samosa price', () => {
  assert.equal(items.length, 43)
  const html = renderToStaticMarkup(createElement(HomePage, { items, categories, onBrowse() {}, onAdd() {} }))
  for (const id of ['samosa-two', 'paneer-royal', 'spicy-paneer-royal', 'veggie-burger', 'pav-bhaji', 'peri-peri-fries']) {
    const item = items.find((entry) => entry.id === id)
    assert.ok(html.includes(item.name))
    assert.ok(html.includes(`$${item.price.toFixed(2)}`))
  }
  assert.equal((html.match(/class="category-tile"/g) ?? []).length, 6)
  assert.ok(html.includes('Menu preview only; online ordering is not yet available.'))
})

test('FR-005, FR-021, NFR-007: pickup details disclose preview status and retain correct contact and hours', () => {
  const html = renderToStaticMarkup(createElement(PickupDetails, { onBrowse() {} }))
  for (const text of ['No payment is taken', 'no order is sent to the kitchen', '1725 Matheson Blvd Unit #3', '(647) 876-8813', 'America/Toronto', '12:30 a.m.']) assert.ok(html.includes(text))
  assert.ok(!html.includes('curbside'))
})


test('About Us: menu and location links retain pickup-only preview boundaries', () => {
  const html = renderToStaticMarkup(createElement(AboutPage, { onBrowse() {} }))
  for (const text of ['About TMC', 'href="#menu"', 'href="#visit"', 'href="tel:+16478768813"', '1725 Matheson Blvd Unit #3', 'Online checkout is not enabled', 'no orders or payments are taken']) assert.ok(html.includes(text))
  assert.equal((html.match(/<h1/g) ?? []).length, 1)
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
