import { mongoApplication } from './mongoApplication.ts'
import { json, localEnabled } from './testEnvironment.ts'
import { quoteCart } from './cartQuote.ts'
import { kitchenApi } from './kitchen.ts'
import { testPayments } from './testPayments.ts'
import type { TestEnv } from './testEnvironment.ts'

export default {
  async fetch(request: Request, env: TestEnv, context?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/mongodb-health' && request.method === 'GET' && env.STORAGE_MIGRATION === 'freeze' && localEnabled(request, env)) {
      const probeUrl = new URL(request.url); probeUrl.pathname = '/api/health'
      return mongoApplication(new Request(probeUrl, request), env)
    }
    if (url.pathname.startsWith('/api/') && env.STORAGE_MIGRATION === 'freeze') return json({ error: 'Storage migration is in progress. Ordering is paused; retry shortly.' }, 503)
    if (url.pathname.startsWith('/api/') && (env.STORAGE_PROVIDER ?? 'mongodb') === 'mongodb') return mongoApplication(request, env, context)
    if (url.pathname.startsWith('/api/') && env.STORAGE_PROVIDER && env.STORAGE_PROVIDER !== 'd1') return json({ error: 'Storage configuration is invalid. Ordering is paused.' }, 503)

    if (url.pathname.startsWith('/api/kitchen/')) return kitchenApi(request, env)
    if (url.pathname.startsWith('/api/test/') || url.pathname === '/api/stripe/webhook') return testPayments(request, env)

    if (url.pathname === '/api/cart/quote') return quoteCart(request, env.DB)

    if (url.pathname === '/api/health' && request.method === 'GET') {
      try {
        await env.DB.prepare('SELECT 1').first()
        return Response.json({ service: 'tmc-pickup-ordering', status: 'ok' })
      } catch {
        return Response.json(
          { service: 'tmc-pickup-ordering', status: 'unavailable' },
          { status: 503 },
        )
      }
    }

    if (url.pathname.startsWith('/api/')) {
      return Response.json({ error: 'Not found' }, { status: 404 })
    }

    return new Response('Not found', { status: 404 })
  },
} satisfies ExportedHandler<Env>
