import { connectMongo } from '../worker/mongoStore.ts'
import { localSettings, updateLocalSettings } from './local-settings.mjs'
import { snapshot, sourceDatabase, fingerprint } from './mongo-snapshot.mjs'

let connection, source
try {
  const env = await localSettings()
  if (env.STORAGE_MIGRATION !== 'freeze') throw new Error('Migration must be frozen and verified before cutover.')
  connection = await connectMongo(env)
  const marker = await connection.store.db.collection('tmc_storage_migrations').findOne({ _id: 'd1-to-atlas-v1' })
  if (marker?.state !== 'verified') throw new Error('Atlas migration is not verified.')
  source = await sourceDatabase()
  if (fingerprint(snapshot(source)) !== marker.source_fingerprint) throw new Error('Original records changed after migration. Do not switch storage until reconciled.')
  // Exercise the actual Cloudflare runtime/driver while normal APIs are frozen.
  const probe = await fetch('http://127.0.0.1:5174/api/mongodb-health', { signal: AbortSignal.timeout(20000) })
  const result = await probe.json()
  if (!probe.ok || result.storage !== 'mongodb') throw new Error('The local Cloudflare runtime could not verify Atlas. Cutover stopped with the API paused.')
  await updateLocalSettings({ STORAGE_PROVIDER: 'mongodb', STORAGE_MIGRATION: 'none' })
  let verified = false
  for (let i=0;i<30;i++) {
    try {
      const response = await fetch('http://127.0.0.1:5174/api/health', { signal: AbortSignal.timeout(12000) })
      const data = await response.json()
      if (response.ok && data.storage === 'mongodb') { verified = true; break }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  if (!verified) { await updateLocalSettings({ STORAGE_MIGRATION: 'freeze' }); throw new Error('MongoDB cutover could not be verified. API remains paused; no local fallback was enabled.') }
  console.log('App storage switched to MongoDB Atlas and verified through the local Cloudflare Worker.')
  console.log('Menu, saved test orders, history and kitchen credential were preserved. Sign in again at http://127.0.0.1:5174/#kitchen.')
  console.log('Original local files remain as a rollback source. No public deployment or live payments were enabled.')
} catch(error) {
  const safe = error instanceof Error && /^(Migration must|Atlas migration|Original records|The local Cloudflare|MongoDB cutover)/.test(error.message)
  console.error(safe ? error.message : 'Cutover failed safely. Check Atlas connectivity. No credentials or customer data are printed.')
  process.exitCode = 1
} finally { source?.close(); await connection?.client.close().catch(()=>{}) }
