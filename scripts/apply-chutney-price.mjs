// FR-012: owner price correction in the existing sandbox, never historical order lines.
import { localSettings } from './local-settings.mjs'
import { connectMongo } from '../worker/mongoStore.ts'
import { mongoQuote } from '../worker/mongoMenu.ts'
let connection
try {
  const env = await localSettings()
  if (env.LOCAL_TEST_ENABLED !== 'true' || env.STORAGE_PROVIDER !== 'mongodb') throw new Error('Sandbox not selected')
  connection = await connectMongo(env)
  const { store } = connection
  await store.transaction(async session => {
    const item = await store.collection('menu_items').findOne({ _id: 'garlic-chutney' }, { session })
    if (!item || item.name !== 'Garlic Chutney' || item.category_id !== 'category-6' || ![200, 149].includes(item.base_price_cents)) throw new Error('Unexpected item')
    await store.collection('menu_items').updateOne({ _id: item._id }, { $set: { base_price_cents: 149, updated_at: new Date().toISOString() } }, { session })
  })
  const response = await mongoQuote(new Request('http://127.0.0.1:5174/api/cart/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ id: 'garlic-chutney', quantity: 1 }] }) }), store)
  if (response.status !== 200 || (await response.json()).subtotalCents !== 149) throw new Error('Quote failed')
  console.log('Sandbox Garlic Chutney price verified at $1.49. Historical order records unchanged.')
} catch { console.error('Sandbox price update could not be verified; check connectivity or conflicting menu data. No credentials or customer records printed.'); process.exitCode = 1 }
finally { await connection?.client.close() }
