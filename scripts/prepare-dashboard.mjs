import { connectMongo } from '../worker/mongoStore.ts'
import { localSettings } from './local-settings.mjs'
let connection
try {
  connection=await connectMongo(await localSettings())
  await connection.store.ensureIndexes()
  console.log('Dashboard email/tracking collections and indexes prepared. Existing orders were not changed.')
} catch { console.error('Dashboard storage preparation failed safely. Check Atlas connectivity.');process.exitCode=1 }
finally { await connection?.client.close().catch(()=>{}) }
