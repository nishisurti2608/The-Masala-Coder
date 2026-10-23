import { emailConfigured, processEmailOutbox } from './emailOutbox.ts'
import { connectMongo } from './mongoStore.ts'
import type { MongoEnv, MongoStore } from './mongoStore.ts'
import { mongoKitchen } from './mongoKitchen.ts'
import { mongoPayments } from './mongoPayments.ts'
import { mongoQuote } from './mongoMenu.ts'
import { json, localEnabled, sameOrigin } from './testEnvironment.ts'
import type { TestEnv } from './testEnvironment.ts'
import type { Gateway } from './testPayments.ts'

export async function mongoRoutes(request: Request, env: TestEnv, store: MongoStore, gateway?: Gateway, now?: Date): Promise<Response> {
  const path = new URL(request.url).pathname
  if (!localEnabled(request, env)) return json({ error: 'Local MongoDB sandbox testing is not enabled.' }, 503)
  if (path.startsWith('/api/kitchen/')) {
    if (request.method !== 'GET' && !sameOrigin(request)) return json({ error: 'Use the local kitchen page.' }, 403)
    return mongoKitchen(request, store, env)
  }
  if (path.startsWith('/api/test/') || path === '/api/stripe/webhook') return mongoPayments(request, env, store, gateway, now)
  if (path === '/api/cart/quote') return mongoQuote(request, store)
  if (path === '/api/health' && request.method === 'GET') {
    await store.db.command({ ping: 1 })
    return json({ service: 'tmc-pickup-ordering', status: 'ok', storage: 'mongodb', database: 'tmc_sandbox' })
  }
  return json({ error: 'Not found' }, 404)
}

export async function mongoApplication(request: Request, env: TestEnv & MongoEnv, context?: ExecutionContext): Promise<Response> {
  if (!localEnabled(request, env)) return json({ error: 'Local MongoDB sandbox testing is not enabled.' }, 503)
  let closeHere = true
  let connection: Awaited<ReturnType<typeof connectMongo>> | undefined
  try {
    connection = await connectMongo(env)
    const marker = await connection.store.db.collection<{ _id: string; state: string }>('tmc_storage_migrations').findOne({ _id: 'd1-to-atlas-v1' })
    if (marker?.state !== 'verified') throw new Error('Migration not verified')
    const response = await mongoRoutes(request, env, connection.store)
    const path = new URL(request.url).pathname
    if (context && response.ok && emailConfigured(env) && ['/api/stripe/webhook','/api/kitchen/status','/api/kitchen/heartbeat','/api/kitchen/email/process'].includes(path)) {
      const current = connection
      closeHere = false
      context.waitUntil(processEmailOutbox(current.store,env).catch(()=>{}).finally(()=>current.client.close().catch(()=>{})))
    }
    return response
  } catch {
    return json({ error: 'MongoDB storage could not be safely verified. Ordering is paused. No local database fallback is used.' }, 503)
  } finally { if (closeHere) await connection?.client.close().catch(() => {}) }
}
