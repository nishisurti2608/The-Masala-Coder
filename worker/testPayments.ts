import Stripe from 'stripe'
import { quoteCart } from './cartQuote.ts'
import { validateContact } from '../src/checkoutContact.ts'
import { boundedJson, hash, json, kitchenConnected, localEnabled, sameOrigin, stripeConfigured } from './testEnvironment.ts'
import type { TestEnv } from './testEnvironment.ts'

export type Gateway = {
  create(params: Stripe.Checkout.SessionCreateParams, key: string): Promise<Stripe.Checkout.Session>
  retrieve(id: string): Promise<Stripe.Checkout.Session>
  verify(raw: string, signature: string, secret: string): Promise<Stripe.Event>
}
export function gateway(env: TestEnv): Gateway {
  const stripe = new Stripe(env.STRIPE_TEST_SECRET_KEY!, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 1, timeout: 10000 })
  return {
    create: (params, key) => stripe.checkout.sessions.create(params, { idempotencyKey: key }),
    retrieve: id => stripe.checkout.sessions.retrieve(id),
    verify: (raw, signature, secret) => stripe.webhooks.constructEventAsync(raw, signature, secret, 300, Stripe.createSubtleCryptoProvider()),
  }
}
type Quote = { lines: { id: string; name: string; quantity: number; unitPriceCents: number; lineTotalCents: number }[]; subtotalCents: number; taxCents: number; totalCents: number }
type Attempt = { id: string; order_id: string; amount_cents: number; stripe_checkout_session_id: string | null; state: string }
type CheckoutRequest = { token_hash: string; request_hash: string; order_id: string; attempt_id: string; expires_at: string }

export function acceptingAsap(now = new Date()): boolean {
  const fields = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'short', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now).map(p => [p.type, p.value]))
  const seconds = Number(fields.hour) * 3600 + Number(fields.minute) * 60 + Number(fields.second)
  return seconds <= 30 * 60 || seconds >= (fields.weekday === 'Sun' ? 11 : 10) * 3600
}

export async function testPayments(request: Request, env: TestEnv, injected?: Gateway, now = new Date()): Promise<Response> {
  if (!localEnabled(request, env)) return json({ error: 'Local payment testing is not enabled.' }, 503)
  const path = new URL(request.url).pathname
  if (path === '/api/test/readiness' && request.method === 'GET') {
    try {
      const settings = await env.DB.prepare('SELECT ordering_paused FROM restaurant_settings WHERE id = 1').first<{ ordering_paused: number }>()
      if (!settings) throw new Error('Missing settings')
      return json({ testMode: true, stripeConfigured: stripeConfigured(env), kitchenConnected: await kitchenConnected(env.DB), orderingPaused: settings.ordering_paused === 1, acceptingAsap: acceptingAsap(now), prepMinutes: 30, scheduledEnabled: false })
    } catch { return json({ error: 'Local database is unavailable. Test checkout is blocked.' }, 503) }
  }
  if (path === '/api/test/order-status' && request.method === 'POST') {
    if (!sameOrigin(request)) return json({ error: 'Use the local ordering page.' }, 403)
    try {
      const body = await boundedJson(request, 1024)
      if (typeof body.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) return json({ error: 'Order access is invalid.' }, 400)
      const order = await env.DB.prepare(`SELECT o.order_number, o.payment_state, o.kitchen_status, o.requested_ready_at FROM test_checkout_requests r JOIN orders o ON o.id=r.order_id WHERE r.token_hash=? AND r.expires_at>? AND o.is_test=1`).bind(await hash(body.token), new Date().toISOString()).first()
      if (!order) return json({ error: 'Order reference is unavailable or expired.' }, 404)
      return json({ ...order, verified: order.payment_state === 'paid' })
    } catch { return json({ error: 'Cannot verify this order right now. Do not pay again; retry this status check.' }, 503) }
  }
  if (!stripeConfigured(env)) return json({ error: 'Stripe sandbox credentials are not configured. No payment was started.' }, 503)
  const stripe = injected ?? gateway(env)
  if (path === '/api/stripe/webhook' && request.method === 'POST') {
    let event: Stripe.Event
    try {
      const size = Number(request.headers.get('content-length') ?? 0)
      if (size > 262144) return json({ error: 'Event too large.' }, 413)
      const raw = await request.text()
      if (new TextEncoder().encode(raw).byteLength > 262144) return json({ error: 'Event too large.' }, 413)
      event = await stripe.verify(raw, request.headers.get('stripe-signature') ?? '', env.STRIPE_TEST_WEBHOOK_SECRET!)
      if (event.livemode !== false) return json({ error: 'Live events are not permitted.' }, 400)
    } catch { return json({ error: 'Invalid Stripe signature.' }, 400) }
    if (event.type !== 'checkout.session.completed') return json({ received: true })
    try {
      if (await env.DB.prepare('SELECT event_id FROM stripe_events WHERE event_id=?').bind(event.id).first()) return json({ received: true })
      const payload = event.data.object as Stripe.Checkout.Session
      const session = await stripe.retrieve(payload.id)
      if (session.livemode !== false || session.mode !== 'payment' || session.status !== 'complete' || session.payment_status !== 'paid') return json({ error: 'Payment is not verified as paid.' }, 409)
      const attempt = await env.DB.prepare('SELECT * FROM payment_attempts WHERE id=?').bind(session.metadata?.attempt_id ?? '').first<Attempt>()
      const order = attempt && await env.DB.prepare('SELECT id, subtotal_cents, tax_cents, total_cents, payment_state, is_test FROM orders WHERE id=?').bind(attempt.order_id).first<{ id: string; subtotal_cents: number; tax_cents: number; total_cents: number; payment_state: string; is_test: number }>()
      if (!attempt || !order || order.is_test !== 1 || session.metadata?.order_id !== order.id || session.currency !== 'cad' || session.amount_total !== attempt.amount_cents || session.amount_total !== order.total_cents ||
        (attempt.stripe_checkout_session_id && attempt.stripe_checkout_session_id !== session.id) || !['pending','succeeded'].includes(attempt.state) || !['pending','paid'].includes(order.payment_state) || typeof session.payment_intent !== 'string') {
        return json({ error: 'Payment does not match the saved checkout.' }, 409)
      }
      const snapshot = await env.DB.prepare('SELECT quantity, unit_price_cents, line_total_cents FROM payment_attempt_lines WHERE payment_attempt_id=?').bind(attempt.id).all<{ quantity: number; unit_price_cents: number; line_total_cents: number }>()
      if (!snapshot.success || !snapshot.results.length || snapshot.results.some(line => !Number.isSafeInteger(line.quantity) || line.quantity < 1 || !Number.isSafeInteger(line.unit_price_cents) || line.unit_price_cents < 0 || line.line_total_cents !== line.quantity * line.unit_price_cents) ||
        snapshot.results.reduce((sum, line) => sum + line.line_total_cents, 0) !== order.subtotal_cents || order.subtotal_cents + order.tax_cents !== order.total_cents || Math.floor((order.subtotal_cents * 13 + 50) / 100) !== order.tax_cents) {
        return json({ error: 'Saved order items could not be verified. Retry after storage is repaired.' }, 503)
      }
      const accepted = new Date().toISOString()
      const ready = new Date(Date.now() + 30 * 60000).toISOString()
      await env.DB.batch([
        env.DB.prepare('UPDATE payment_attempts SET state=\'succeeded\', stripe_checkout_session_id=?, stripe_payment_intent_id=?, updated_at=? WHERE id=? AND state=\'pending\'').bind(session.id, session.payment_intent, accepted, attempt.id),
        env.DB.prepare(`UPDATE orders SET payment_state='paid', kitchen_status='new', accepted_at=?, requested_ready_at=?, updated_at=? WHERE id=? AND payment_state='pending' AND is_test=1`).bind(accepted, ready, accepted, order.id),
        env.DB.prepare(`INSERT INTO order_lines (id, order_id, source_payment_attempt_id, menu_item_id, item_name_snapshot, selected_options_json, quantity, unit_price_cents, line_total_cents)
          SELECT l.id, ?, l.payment_attempt_id, l.menu_item_id, l.item_name_snapshot, l.selected_options_json, l.quantity, l.unit_price_cents, l.line_total_cents FROM payment_attempt_lines l WHERE l.payment_attempt_id=?
          ON CONFLICT(id) DO NOTHING`).bind(order.id, attempt.id),
        env.DB.prepare(`INSERT INTO order_status_events (id, order_id, new_status, actor_type) VALUES (?, ?, 'new', 'system') ON CONFLICT(id) DO NOTHING`).bind(`${attempt.id}:paid`, order.id),
        env.DB.prepare('INSERT INTO stripe_events (event_id, event_type) VALUES (?, ?) ON CONFLICT(event_id) DO NOTHING').bind(event.id, event.type),
      ])
      return json({ received: true })
    } catch { return json({ error: 'Payment storage is unavailable. Retry event delivery.' }, 503) }
  }
  if (path !== '/api/test/checkout' || request.method !== 'POST') return json({ error: 'Not found' }, 404)
  if (!sameOrigin(request)) return json({ error: 'Use the local ordering page.' }, 403)
  try {
    const body = await boundedJson(request)
    if (typeof body.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) return json({ error: 'Checkout request ID is invalid.' }, 400)
    if (!body.contact || typeof body.contact !== 'object') return json({ error: 'Guest details are required.' }, 400)
    const contact = body.contact as Record<string, unknown>
    if (typeof contact.name !== 'string' || typeof contact.mobile !== 'string' || typeof contact.email !== 'string') return json({ error: 'Guest details are required.' }, 400)
    const details = { name: contact.name.trim(), mobile: contact.mobile.trim(), email: contact.email.trim() }
    if (Object.keys(validateContact(details)).length) return json({ error: 'Check your name, mobile number and email.' }, 400)
    if (body.pickupType !== 'asap') return json({ error: 'Only ASAP pickup is available in this test slice.' }, 400)
    const checked = await quoteCart(new Request(request.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: body.items }) }), env.DB)
    if (!checked.ok) return checked
    const quote = await checked.json<Quote>()
    quote.lines.sort((a, b) => a.id.localeCompare(b.id))
    if (quote.totalCents < 50) return json({ error: 'Test checkout total is too small.' }, 400)
    const tokenHash = await hash(body.token)
    const requestHash = await hash(JSON.stringify({ details, lines: quote.lines.slice().sort((a, b) => a.id.localeCompare(b.id)), total: quote.totalCents }))
    let saved = await env.DB.prepare('SELECT * FROM test_checkout_requests WHERE token_hash=?').bind(tokenHash).first<CheckoutRequest>()
    if (saved && (saved.request_hash !== requestHash || Date.parse(saved.expires_at) <= Date.now())) return json({ error: 'This checkout has changed or expired. Start again from the cart.' }, 409)
    if (saved) {
      const old = await env.DB.prepare('SELECT * FROM payment_attempts WHERE id=?').bind(saved.attempt_id).first<Attempt>()
      if (!old || old.state !== 'pending') return json({ error: 'This payment is already being processed. Check your order status instead of paying again.' }, 409)
    }
    const settings = await env.DB.prepare('SELECT ordering_paused, order_cutoff_local_time FROM restaurant_settings WHERE id=1').first<{ ordering_paused: number; order_cutoff_local_time: string }>()
    if (!settings || settings.ordering_paused !== 0 || settings.order_cutoff_local_time !== '00:30' || !acceptingAsap(now) || !await kitchenConnected(env.DB)) return json({ error: 'Test checkout is paused. Keep the kitchen dashboard signed in and connected, and check opening hours.' }, 503)
    if (!saved) {
      const orderId = crypto.randomUUID()
      const attemptId = crypto.randomUUID()
      const number = `TEST-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
      const expires = new Date(Date.now() + 8 * 3600000).toISOString()
      const statements = [
        env.DB.prepare(`INSERT INTO orders (id, order_number, customer_name, customer_phone, customer_email, pickup_type, subtotal_cents, tax_cents, total_cents, is_test) VALUES (?, ?, ?, ?, ?, 'asap', ?, ?, ?, 1)`).bind(orderId, number, details.name, details.mobile, details.email, quote.subtotalCents, quote.taxCents, quote.totalCents),
        env.DB.prepare(`INSERT INTO payment_attempts (id, order_id, purpose, amount_cents) VALUES (?, ?, 'initial_order', ?)`).bind(attemptId, orderId, quote.totalCents),
        env.DB.prepare('INSERT INTO test_checkout_requests (token_hash, request_hash, order_id, attempt_id, expires_at) VALUES (?, ?, ?, ?, ?)').bind(tokenHash, requestHash, orderId, attemptId, expires),
        ...quote.lines.map(line => env.DB.prepare(`INSERT INTO payment_attempt_lines (id, payment_attempt_id, menu_item_id, item_name_snapshot, quantity, unit_price_cents, line_total_cents) VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(crypto.randomUUID(), attemptId, line.id, line.name, line.quantity, line.unitPriceCents, line.lineTotalCents)),
      ]
      try { await env.DB.batch(statements) } catch {
        // A simultaneous retry can win the unique token constraint; use its saved request only when identical.
        const concurrent = await env.DB.prepare('SELECT * FROM test_checkout_requests WHERE token_hash=?').bind(tokenHash).first<CheckoutRequest>()
        if (!concurrent || concurrent.request_hash !== requestHash) throw new Error('Pending checkout not persisted')
      }
      saved = await env.DB.prepare('SELECT * FROM test_checkout_requests WHERE token_hash=?').bind(tokenHash).first<CheckoutRequest>()
      if (!saved) throw new Error('Pending checkout not persisted')
    }
    if (Date.parse(saved.expires_at) - 27000000 <= Date.now()) return json({ error: 'This test checkout expired. Start again from the cart.' }, 409)
    const origin = new URL(request.url).origin
    const session = await stripe.create({
      mode: 'payment', allowed_payment_method_types: ['card'], customer_email: details.email,
      success_url: `${origin}/#payment/${body.token}`, cancel_url: `${origin}/#menu`,
      expires_at: Math.floor(Date.parse(saved.expires_at) / 1000) - 25200,
      metadata: { order_id: saved.order_id, attempt_id: saved.attempt_id },
      line_items: [
        ...quote.lines.map(line => ({ quantity: line.quantity, price_data: { currency: 'cad', unit_amount: line.unitPriceCents, product_data: { name: line.name } } })),
        { quantity: 1, price_data: { currency: 'cad', unit_amount: quote.taxCents, product_data: { name: 'Ontario HST (13%)' } } },
      ],
    }, saved.attempt_id)
    if (session.livemode !== false || session.status !== 'open' || !session.url || new URL(session.url).origin !== 'https://checkout.stripe.com') throw new Error('Invalid test checkout')
    const written = await env.DB.prepare('UPDATE payment_attempts SET stripe_checkout_session_id=? WHERE id=? AND (stripe_checkout_session_id IS NULL OR stripe_checkout_session_id=?)').bind(session.id, saved.attempt_id, session.id).run()
    if (written.meta.changes !== 1) throw new Error('Session link not persisted')
    return json({ url: session.url, testMode: true })
  } catch { return json({ error: 'Test checkout could not be safely prepared. No order is confirmed. Retry from this screen; do not start a second payment.' }, 503) }
}
