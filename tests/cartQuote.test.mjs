import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { quoteCart } from '../worker/cartQuote.ts'
import worker from '../worker/index.ts'
import { readMenuSnapshot } from '../scripts/menu-snapshot.mjs'

const cheddarUpdate = await readFile('migrations/0011_cheddar_cheese_slice.sql', 'utf8')
const dipUpdate = await readFile('migrations/0010_spicy_dip_and_chutney_price.sql', 'utf8')
const chutneyPrice = await readFile('migrations/0009_garlic_chutney_price.sql', 'utf8')
const extras = await readFile('migrations/0008_owner_extras.sql', 'utf8')
const schema = await readFile('migrations/0001_initial_schema.sql', 'utf8')
const menu = await readFile('migrations/0002_menu_snapshot.sql', 'utf8')
const nameCorrection = await readFile('migrations/0005_aloo_puff_name.sql', 'utf8')
const categoryCorrection = await readFile('migrations/0007_indo_chinese_category.sql', 'utf8')
const menuCorrection = await readFile('migrations/0006_owner_menu_corrections.sql', 'utf8')
function database(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())
  sqlite.exec(schema)
  sqlite.exec(menu)
  sqlite.exec(nameCorrection)
  sqlite.exec(menuCorrection)
  sqlite.exec(categoryCorrection)
  sqlite.exec(extras)
  sqlite.exec(chutneyPrice)
  sqlite.exec(dipUpdate)
  sqlite.exec(cheddarUpdate)
  return { sqlite, db: { prepare(sql) { return { bind(...values) { return { async all() { return { success: true, results: sqlite.prepare(sql).all(...values) } } } } } } } }
}
function request(items, extra = {}) {
  return new Request('https://tmc.test/api/cart/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items, ...extra }) })
}
const selection = [{ id: 'paneer-royal', quantity: 1 }, { id: 'peri-peri-fries', quantity: 1 }]

test('FR-010/012: migrated D1 menu exactly preserves all current menu IDs, names, categories, prices, and photos', async t => {
  const { sqlite } = database(t)
  const rows = sqlite.prepare('SELECT m.id, m.name, m.base_price_cents, m.image_url, c.name AS category FROM menu_items m JOIN menu_categories c ON c.id=m.category_id WHERE m.is_active = 1 ORDER BY m.sort_order').all()
  const items = await readMenuSnapshot()
  assert.equal(rows.length, 46)
  assert.deepEqual(rows.map(row => ({ id: row.id, name: row.name, category: row.category, price: row.base_price_cents, image: row.image_url })), items.map(item => ({ id: item.id, name: item.name, category: item.category, price: Math.round(item.price * 100), image: item.image ?? null })))
})

test('FR-012/013: Schezwan Rice keeps its ID and price; retired Chinese Bhel cannot be quoted', async t => {
  const { sqlite, db } = database(t)
  sqlite.exec(menuCorrection)
  const rice = await (await quoteCart(request([{ id: 'fried-rice', quantity: 1 }]), db)).json()
  assert.equal(rice.lines[0].name, 'Veg Schezwan Rice')
  assert.equal(rice.subtotalCents, 1299)
  assert.equal((await quoteCart(request([{ id: 'chinese-bhel', quantity: 1 }]), db)).status, 409)
  assert.equal(sqlite.prepare("SELECT is_active FROM menu_items WHERE id = 'chinese-bhel'").get().is_active, 0)
})

test('FR-012: owner name correction is idempotent and server quotes Aloo Puff at the unchanged price', async t => {
  const { sqlite, db } = database(t)
  sqlite.exec(nameCorrection)
  const item = sqlite.prepare('SELECT id, name, base_price_cents FROM menu_items WHERE id = ?').get('aloo-puff')
  assert.deepEqual({ ...item }, { id: 'aloo-puff', name: 'Aloo Puff', base_price_cents: 299 })
  const response = await quoteCart(request([{ id: 'aloo-puff', quantity: 1 }]), db)
  assert.equal(response.status, 200)
  const quote = await response.json()
  assert.equal(quote.subtotalCents, 299)
  assert.ok(JSON.stringify(quote).includes('Aloo Puff'))
  assert.ok(!JSON.stringify(quote).includes('Aloo Fat'))
})

test('NFR-007: server ignores forged browser prices, adds owner-approved 13% HST, and creates no order', async t => {
  const { sqlite, db } = database(t)
  const response = await quoteCart(request(selection.map(item => ({ ...item, price: 1 })), { totalCents: 2, taxCents: 0 }), db)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const quote = await response.json()
  assert.equal(quote.subtotalCents, 1548)
  assert.equal(quote.taxCents, 201)
  assert.equal(quote.totalCents, 1749)
  assert.equal(quote.currency, 'CAD')
  assert.equal(quote.checkoutEnabled, false)
  for (const table of ['orders', 'order_lines', 'payment_attempts', 'stripe_events']) assert.equal(sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count, 0)
})

test('13% HST rounds half cents up once per subtotal, and quantities are included', async t => {
  const { sqlite, db } = database(t)
  sqlite.prepare('UPDATE menu_items SET base_price_cents = 50 WHERE id = ?').run('paneer-royal')
  const one = await (await quoteCart(request([{ id: 'paneer-royal', quantity: 1 }]), db)).json()
  assert.equal(one.taxCents, 7)
  const two = await (await quoteCart(request([{ id: 'paneer-royal', quantity: 2 }]), db)).json()
  assert.equal(two.subtotalCents, 100)
  assert.equal(two.taxCents, 13)
})

test('FR-013: unknown, inactive, out-of-stock items and inactive categories cannot receive a quote', async t => {
  const { sqlite, db } = database(t)
  assert.equal((await quoteCart(request([{ id: 'not-a-menu-item', quantity: 1 }]), db)).status, 409)
  for (const field of ['is_active', 'is_out_of_stock']) {
    sqlite.exec(`UPDATE menu_items SET ${field} = ${field === 'is_active' ? 0 : 1} WHERE id = 'paneer-royal'`)
    assert.equal((await quoteCart(request(selection), db)).status, 409)
    sqlite.exec(`UPDATE menu_items SET ${field} = ${field === 'is_active' ? 1 : 0} WHERE id = 'paneer-royal'`)
  }
  sqlite.exec('UPDATE menu_categories SET is_active = 0')
  assert.equal((await quoteCart(request(selection), db)).status, 409)
})

test('Invalid quantities, duplicate IDs, injection text, and oversized requests are rejected', async t => {
  const { db } = database(t)
  const cases = [[], null, [{ id: 'paneer-royal', quantity: 0 }], [{ id: 'paneer-royal', quantity: -1 }], [{ id: 'paneer-royal', quantity: 1.5 }], [{ id: 'paneer-royal', quantity: '1' }], [{ id: 'paneer-royal', quantity: 100 }], [selection[0], selection[0]], [{ id: "' OR 1=1 --", quantity: 1 }], Array.from({ length: 51 }, (_, i) => ({ id: `item-${i}`, quantity: 1 }))]
  for (const items of cases) assert.equal((await quoteCart(request(items), db)).status, 400)
  assert.equal((await quoteCart(request(selection, { padding: 'x'.repeat(9000) }), db)).status, 413)
  assert.equal((await quoteCart(new Request('https://tmc.test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken' }), db)).status, 400)
  assert.equal((await quoteCart(new Request('https://tmc.test'), db)).status, 405)
  assert.equal((await quoteCart(new Request('https://tmc.test', { method: 'POST', body: 'hello' }), db)).status, 415)
})

test('NFR-007: unavailable or corrupt storage fails closed without returning a total', async t => {
  const failure = await quoteCart(request(selection), { prepare() { throw new Error('Private internal database details') } })
  assert.equal(failure.status, 503)
  const body = await failure.json()
  assert.ok(!JSON.stringify(body).includes('Private internal'))
  assert.ok(!('totalCents' in body))
  const { sqlite, db } = database(t)
  sqlite.exec("UPDATE menu_items SET base_price_cents = 9007199254740991 WHERE id = 'paneer-royal'")
  assert.equal((await quoteCart(request(selection), db)).status, 503)
})

test('FR-021/022: checkout and kitchen routes remain unavailable and quote route performs no payment', async t => {
  const { db } = database(t)
  const response = await worker.fetch(request(selection), { DB: db, STORAGE_PROVIDER: 'd1' })
  assert.equal(response.status, 200)
  for (const path of ['/api/checkout', '/api/kitchen/orders', '/api/stripe/webhook']) {
    assert.equal((await worker.fetch(new Request(`https://tmc.test${path}`, { method: 'POST' }), { DB: db, STORAGE_PROVIDER: 'd1' })).status, path === '/api/checkout' ? 404 : 503)
  }
})


test('FR-010/012: owner extras quote in cents, migration is repeatable and forged prices cannot override them', async t => {
  const { sqlite, db } = database(t)
  sqlite.exec(extras)
  sqlite.exec(chutneyPrice)
  sqlite.exec(dipUpdate)
  sqlite.exec(cheddarUpdate)
  const response = await quoteCart(request([{ id: 'garlic-chutney', quantity: 2, price: 0 }, { id: 'butter-bun', quantity: 3, price: 0 }, { id: 'spicy-dip', quantity: 1, price: 0 }]), db)
  assert.equal(response.status, 200)
  const quote = await response.json()
  assert.equal(quote.subtotalCents, 649)
  assert.equal(quote.taxCents, 84)
  assert.equal(quote.totalCents, 733)
  assert.deepEqual(quote.lines.map(line => line.name), ['Garlic Chutney', 'Butter Bun', 'Spicy Dip'])
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM menu_items WHERE id IN ('garlic-chutney','butter-bun') AND category_id = 'category-6'").get().count, 2)
})

test('FR-010/NFR-007: validated drink/spice choices stay distinct, do not change prices, and reject unknown or missing options', async t => {
  const { db } = database(t)
  const response = await quoteCart(request([{ id: 'pop', choice: 'Diet Coke', quantity: 1 }, { id: 'pop', choice: 'Fanta', quantity: 2 }, { id: 'pav-bhaji', choice: 'Extra Indian Spicy', quantity: 1 }]), db)
  assert.equal(response.status, 200)
  const quote = await response.json()
  assert.equal(quote.subtotalCents, 1196)
  assert.deepEqual(quote.lines.map(line => line.selectedOptions), [['Diet Coke'], ['Fanta'], ['Extra Indian Spicy']])
  for (const items of [[{ id: 'pop', quantity: 1 }], [{ id: 'pav-bhaji', choice: 'Unknown', quantity: 1 }], [{ id: 'pop', choice: 'Mild', quantity: 1 }], [{ id: 'water', choice: 'Fanta', quantity: 1 }], [{ id: 'pop', choice: 'Diet Coke', quantity: 1 }, { id: 'pop', choice: 'Diet Coke', quantity: 1 }]]) assert.equal((await quoteCart(request(items), db)).status, 400)
})

test('FR-010/NFR-007: server validates dietary requests, bounded kitchen instructions and no-spice items', async t => {
  const { db } = database(t)
  const response = await quoteCart(request([{ id: 'samosa-two', quantity: 1, swaminarayan: true, instructions: '  Pack separately ~ | %  ' }, { id: 'samosa-two', quantity: 1 }]), db)
  assert.equal(response.status, 200)
  const quote = await response.json()
  assert.equal(quote.subtotalCents, 698)
  assert.deepEqual(quote.lines[0].selectedOptions, ['Swaminarayan', 'Special instructions: Pack separately ~ | %'])
  assert.deepEqual(quote.lines[1].selectedOptions, [])
  for (const item of [{ id: 'aloo-puff', choice: 'Mild' }, { id: 'samosa-two', choice: 'Spicy' }, { id: 'paneer-royal', swaminarayan: true }, { id: 'samosa-two', swaminarayan: 'yes' }, { id: 'samosa-two', instructions: 42 }, { id: 'samosa-two', instructions: 'x'.repeat(301) }, { id: 'samosa-two', instructions: 'bad\u0000text' }]) assert.equal((await quoteCart(request([{ ...item, quantity: 1 }]), db)).status, 400)
})
