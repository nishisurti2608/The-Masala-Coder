import { connectMongo, mongoCollections } from '../worker/mongoStore.ts'
import { localSettings, updateLocalSettings } from './local-settings.mjs'
import { snapshot, sourceDatabase, fingerprint } from './mongo-snapshot.mjs'
import { readMenuSnapshot } from './menu-snapshot.mjs'

let connection, source
try {
  const env = await localSettings()
  if (env.LOCAL_TEST_ENABLED !== 'true' || env.STORAGE_PROVIDER === 'mongodb') throw new Error('Only the original local sandbox can be migrated; an active MongoDB database must never be overwritten.')
  connection = await connectMongo(env)
  const { store } = connection
  const markers = store.db.collection('tmc_storage_migrations')
  const marker = await markers.findOne({ _id: 'd1-to-atlas-v1' })
  if (marker?.state === 'verified') throw new Error('This target is already verified. Use mongodb:cutover; do not re-import it.')
  if (!marker) {
    for (const name of mongoCollections) if (await store.collection(name).countDocuments({}) > 0) throw new Error('The target contains application data without a migration marker; nothing was overwritten.')
  }
  await updateLocalSettings({ STORAGE_MIGRATION: 'freeze' })
  console.log('Pausing local API writes for a consistent migration…')
  let frozen = false
  for (let i = 0; i < 40; i++) {
    try {
      const response = await fetch('http://127.0.0.1:5174/api/health', { signal: AbortSignal.timeout(2000) })
      const data = await response.json()
      if (response.status === 503 && data.error?.startsWith('Storage migration')) { frozen = true; break }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  if (!frozen) throw new Error('Start npm run dev so migration pause can be verified, then retry. The local API remains paused.')
  // Let any requests admitted before the freeze finish before taking the snapshot.
  await new Promise(resolve => setTimeout(resolve, 12000))
  source = await sourceDatabase()
  const data = snapshot(source)
  const menu = await readMenuSnapshot()
  const activeMenu = data.menu_items.filter(item => item.is_active === 1)
  if (activeMenu.length !== menu.length || menu.some(item => !activeMenu.some(saved => saved.id === item.id && saved.name === item.name && saved.base_price_cents === Math.round(item.price * 100)))) throw new Error('Menu differs from the approved storefront; migration stopped.')
  const digest = fingerprint(data)
  await markers.updateOne({ _id: 'd1-to-atlas-v1' }, { $set: { state: 'copying', source_fingerprint: digest, started_at: new Date().toISOString() } }, { upsert: true })
  await store.ensureIndexes()
  for (const name of mongoCollections) {
    for (const row of data[name]) await store.collection(name).replaceOne({ _id: row._id }, row, { upsert: true })
    if (await store.collection(name).countDocuments({ _id: { $nin: data[name].map(row => row._id) } }) > 0) throw new Error('The target contains unexpected staged records; migration stopped without deleting them.')
    const saved = (await store.collection(name).find({}).toArray()).sort((a,b) => String(a._id).localeCompare(String(b._id)))
    if (fingerprint(saved) !== fingerprint(data[name])) throw new Error('Atlas copy did not verify; the API remains paused.')
    console.log(`Verified ${name}: ${saved.length} records`)
  }
  if (fingerprint(snapshot(source)) !== digest) throw new Error('The original data changed during migration. Retry before cutover.')
  // Prove actual replica-set transaction rollback before calling the copy verified.
  const probeId = `migration-probe:${crypto.randomUUID()}`
  let rolledBack = false
  try { await store.transaction(async session => { await store.collection('stripe_events').insertOne({ _id: probeId, event_id: probeId }, { session }); throw new Error('EXPECTED_ROLLBACK') }) }
  catch (error) { rolledBack = error instanceof Error && error.message === 'EXPECTED_ROLLBACK' }
  if (!rolledBack || await store.collection('stripe_events').findOne({ _id: probeId })) throw new Error('Atlas transaction rollback did not verify.')
  await markers.updateOne({ _id: 'd1-to-atlas-v1' }, { $set: { state: 'verified', verified_at: new Date().toISOString(), counts: Object.fromEntries(mongoCollections.map(name => [name, data[name].length])) } })
  console.log('Atlas data copy and transaction rollback verified. Original local files were preserved. API stays paused until mongodb:cutover.')
} catch (error) {
  const safe = error instanceof Error && /^(Only the original|This target|The target|Start npm|Menu differs|Atlas copy|The original data|Atlas transaction|Cannot uniquely|Paid source|Source )/.test(error.message)
  console.error(safe ? error.message : 'Migration failed safely. No storage cutover was performed. Check the connection and retry; credentials and customer data are not printed.')
  process.exitCode = 1
} finally { source?.close(); await connection?.client.close().catch(() => {}) }
