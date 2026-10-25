// FR-012/013: apply the October 24 owner corrections only to the configured sandbox.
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
    const menu = store.collection('menu_items')
    const rice = await menu.findOne({ _id: 'fried-rice' }, { session })
    const bhel = await menu.findOne({ _id: 'chinese-bhel' }, { session })
    if (!rice || !['Veg Fried Rice', 'Veg Schezwan Rice'].includes(rice.name) || !bhel || bhel.name !== 'Chinese Bhel') throw new Error('Unexpected menu data')
    await menu.updateOne({ _id: 'fried-rice' }, { $set: { name: 'Veg Schezwan Rice' } }, { session })
    await menu.updateOne({ _id: 'chinese-bhel' }, { $set: { is_active: 0 } }, { session })
  })
  const request = id => new Request('http://127.0.0.1:5174/api/cart/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ id, quantity: 1 }] }) })
  const riceQuote = await mongoQuote(request('fried-rice'), store)
  const retiredQuote = await mongoQuote(request('chinese-bhel'), store)
  if (riceQuote.status !== 200 || (await riceQuote.json()).lines[0].name !== 'Veg Schezwan Rice' || retiredQuote.status !== 409) throw new Error('Quote verification failed')
  console.log('Sandbox verified: Veg Schezwan Rice renamed; Chinese Bhel unavailable for new checkout. Prices and past orders unchanged.')
} catch {
  console.error('Could not verify the sandbox menu correction. Check connectivity and retry; the operation is idempotent. Credentials and customer records are not printed.')
  process.exitCode = 1
} finally {
  await connection?.client.close()
}
