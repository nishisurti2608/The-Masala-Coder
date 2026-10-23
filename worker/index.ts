import { quoteCart } from './cartQuote.ts'

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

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
