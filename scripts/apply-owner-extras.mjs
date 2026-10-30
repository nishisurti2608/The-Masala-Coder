// FR-010/012: add only the two owner-approved Extras to the configured sandbox.
import { localSettings } from './local-settings.mjs'
import { connectMongo } from '../worker/mongoStore.ts'
import { mongoQuote } from '../worker/mongoMenu.ts'

const extras = [
  { id: 'garlic-chutney', name: 'Garlic Chutney', base_price_cents: 149, sort_order: 43 },
  { id: 'butter-bun', name: 'Butter Bun', base_price_cents: 100, sort_order: 44 },
]
let connection
try {
  const env = await localSettings()
  if (env.LOCAL_TEST_ENABLED !== 'true' || env.STORAGE_PROVIDER !== 'mongodb') throw new Error('Sandbox not selected')
  connection = await connectMongo(env)
  const { store } = connection
  await store.transaction(async session => {
    const category = await store.collection('menu_categories').findOne({ _id: 'category-6', name: 'Extras', is_active: 1 }, { session })
    if (!category) throw new Error('Extras category unavailable')
    for (const item of extras) {
      const saved = await store.collection('menu_items').findOne({ _id: item.id }, { session })
      if (saved && (saved.name !== item.name || saved.category_id !== category._id || saved.base_price_cents !== item.base_price_cents)) throw new Error('Conflicting menu item')
      await store.collection('menu_items').updateOne({ _id: item.id }, { $setOnInsert: {
        ...item, category_id: category._id, description: '', item_kind: 'item', image_url: null,
        is_active: 1, is_out_of_stock: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      } }, { upsert: true, session })
    }
  })
  const response = await mongoQuote(new Request('http://127.0.0.1:5174/api/cart/quote', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: extras.map(item => ({ id: item.id, quantity: 1, price: 0 })) }),
  }), store)
  const quote = await response.json()
  if (response.status !== 200 || quote.subtotalCents !== 249 || quote.taxCents !== 32 || quote.totalCents !== 281 || extras.some(item => !quote.lines.some(line => line.id === item.id && line.name === item.name))) throw new Error('Quote verification failed')
  console.log('Sandbox Extras verified: Garlic Chutney $1.49 and Butter Bun $1.00. Existing menu and order records preserved.')
} catch {
  console.error('Could not verify sandbox Extras. Check connectivity or conflicting menu data and retry; no credentials or customer records are printed.')
  process.exitCode = 1
} finally {
  await connection?.client.close()
}
