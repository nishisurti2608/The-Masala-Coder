import { prepMinutes, pickupReadyAt } from './pickupTiming.ts'
import { queueCustomerEmail } from './emailOutbox.ts'
import { lookupTracking } from './mongoTracking.ts'
import Stripe from 'stripe'
import { mongoQuote } from './mongoMenu.ts'
import type { Gateway } from './testPayments.ts'
import { gateway } from './testPayments.ts'
import type { MongoStore } from './mongoStore.ts'
import { customerKey, fields } from './mongoStore.ts'
import { validateContact } from '../src/checkoutContact.ts'
import { boundedJson, hash, json, localEnabled, sameOrigin, stripeConfigured } from './testEnvironment.ts'
import type { TestEnv } from './testEnvironment.ts'

type Quote = { lines: { id: string; name: string; selectedOptions: string[]; quantity: number; unitPriceCents: number; lineTotalCents: number }[]; subtotalCents: number; taxCents: number; totalCents: number }

export async function mongoPayments(request: Request, env: TestEnv, store: MongoStore, injected?: Gateway): Promise<Response> {
  if (!localEnabled(request, env)) return json({ error: 'Local payment testing is not enabled.' }, 503)
  const path = new URL(request.url).pathname
  if (path === '/api/test/track-order' && request.method === 'POST') return lookupTracking(request,store)
  if (path === '/api/test/readiness' && request.method === 'GET') {
    try {
      const settings = await store.collection('restaurant_settings').findOne({ _id: 1 })
      if (!settings) throw new Error('Missing settings')
      return json({ testMode: true, stripeConfigured: stripeConfigured(env), kitchenConnected: await store.heartbeatConnected(), orderingPaused: settings.ordering_paused !== 0, prepMinutes: prepMinutes(settings), acceptingAsap: true, scheduledEnabled: false })
    } catch { return json({ error: 'MongoDB is unavailable. Test checkout is blocked.' }, 503) }
  }
  if (path === '/api/test/order-status' && request.method === 'POST') {
    if (!sameOrigin(request)) return json({ error: 'Use the local ordering page.' }, 403)
    try {
      const body = await boundedJson(request, 1024)
      if (typeof body.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) return json({ error: 'Order access is invalid.' }, 400)
      const accessFilter = { _id: await hash(body.token), expires_at: { $gt: new Date().toISOString() } }
      const saved = await store.collection('test_checkout_requests').findOne(accessFilter) ?? await store.collection('order_tracking_tokens').findOne(accessFilter)
      const row = saved && await store.collection('orders').findOne({ _id: saved.order_id, is_test: 1 })
      const order = row ? fields(row, ['order_number','payment_state','kitchen_status','requested_ready_at','ready_time_updated_at']) : null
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
      if (await store.collection('stripe_events').findOne({ _id: event.id })) return json({ received: true })
      const payload = event.data.object as Stripe.Checkout.Session
      const session = await stripe.retrieve(payload.id)
      if (session.livemode !== false || session.mode !== 'payment' || session.status !== 'complete' || session.payment_status !== 'paid') return json({ error: 'Payment is not verified as paid.' }, 409)
      const attempt = await store.collection('payment_attempts').findOne({ _id: session.metadata?.attempt_id ?? '' })
      const order = attempt && await store.collection('orders').findOne({ _id: attempt.order_id })
      if (!attempt || !order || order.is_test !== 1 || session.metadata?.order_id !== order.id || session.currency !== 'cad' || session.amount_total !== attempt.amount_cents || session.amount_total !== order.total_cents ||
        (attempt.stripe_checkout_session_id && attempt.stripe_checkout_session_id !== session.id) || !['pending','succeeded'].includes(attempt.state) || !['pending','paid'].includes(order.payment_state) || typeof session.payment_intent !== 'string') {
        return json({ error: 'Payment does not match the saved checkout.' }, 409)
      }
      const snapshot = await store.collection('payment_attempt_lines').find({ payment_attempt_id: attempt.id }).sort({ _id: 1 }).toArray()
      if (!snapshot.length || snapshot.some(line => !Number.isSafeInteger(line.quantity) || line.quantity < 1 || !Number.isSafeInteger(line.unit_price_cents) || line.unit_price_cents < 0 || line.line_total_cents !== line.quantity * line.unit_price_cents) ||
        snapshot.reduce((sum, line) => sum + line.line_total_cents, 0) !== order.subtotal_cents || order.subtotal_cents + order.tax_cents !== order.total_cents || Math.floor((order.subtotal_cents * 13 + 50) / 100) !== order.tax_cents) {
        return json({ error: 'Saved order items could not be verified. Retry after storage is repaired.' }, 503)
      }
      const accepted = new Date().toISOString()
      await store.transaction(async tx => {
        if (await store.collection('stripe_events').findOne({ _id: event.id }, { session: tx })) return
        const currentAttempt = await store.collection('payment_attempts').findOne({ _id: attempt.id }, { session: tx })
        const currentOrder = await store.collection('orders').findOne({ _id: order.id }, { session: tx })
        if (!currentAttempt || !currentOrder || currentAttempt.stripe_checkout_session_id !== session.id || currentAttempt.amount_cents !== session.amount_total || currentOrder.total_cents !== order.total_cents || currentOrder.is_test !== 1) throw new Error('Payment changed')
        if (currentOrder.payment_state === 'pending' && currentAttempt.state === 'pending') {
          const settings=await store.collection('restaurant_settings').findOne({_id:1},{session:tx})
          if (!settings) throw new Error('Settings missing')
          const ready=pickupReadyAt(prepMinutes(settings),new Date(accepted))
          await store.collection('restaurant_settings').updateOne({_id:1},{$inc:{timing_sequence:1}},{session:tx})
          const currentLines = await store.collection('payment_attempt_lines').find({ payment_attempt_id: attempt.id }, { session: tx }).sort({ _id: 1 }).toArray()
          if (JSON.stringify(currentLines) !== JSON.stringify(snapshot)) throw new Error('Saved items changed')
          await store.collection('payment_attempts').updateOne({ _id: attempt.id, state: 'pending' }, { $set: { state: 'succeeded', stripe_payment_intent_id: session.payment_intent, updated_at: accepted } }, { session: tx })
          await store.collection('orders').updateOne({ _id: order.id, payment_state: 'pending' }, { $set: { payment_state: 'paid', kitchen_status: 'new', accepted_at: accepted, requested_ready_at: ready, updated_at: accepted } }, { session: tx })
          for (const line of snapshot) await store.collection('order_lines').insertOne({ ...line, order_id: order.id, source_payment_attempt_id: attempt.id, created_at: accepted }, { session: tx })
          const id = `${attempt.id}:paid`
          await store.collection('order_status_events').insertOne({ _id: id, id, order_id: order.id, previous_status: null, new_status: 'new', actor_type: 'system', created_at: accepted }, { session: tx })
          await queueCustomerEmail(store,{...currentOrder,payment_state:'paid',requested_ready_at:ready},'accepted',tx,accepted)
        } else if (currentOrder.payment_state !== 'paid' || currentAttempt.state !== 'succeeded') throw new Error('Payment state changed')
        await store.collection('stripe_events').insertOne({ _id: event.id, event_id: event.id, event_type: event.type, processed_at: accepted }, { session: tx })
      })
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
    const checked = await mongoQuote(new Request(request.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: body.items }) }), store)
    if (!checked.ok) return checked
    const quote = await checked.json<Quote>()
    quote.lines.sort((a, b) => `${a.id}:${JSON.stringify(a.selectedOptions)}`.localeCompare(`${b.id}:${JSON.stringify(b.selectedOptions)}`))
    if (quote.totalCents < 50) return json({ error: 'Test checkout total is too small.' }, 400)
    const tokenHash = await hash(body.token)
    const requestHash = await hash(JSON.stringify({ details, lines: quote.lines.slice().sort((a, b) => `${a.id}:${JSON.stringify(a.selectedOptions)}`.localeCompare(`${b.id}:${JSON.stringify(b.selectedOptions)}`)), total: quote.totalCents }))
    let saved = await store.collection('test_checkout_requests').findOne({ _id: tokenHash })
    if (saved && (saved.request_hash !== requestHash || Date.parse(saved.expires_at) <= Date.now())) return json({ error: 'This checkout has changed or expired. Start again from the cart.' }, 409)
    if (saved) {
      const old = await store.collection('payment_attempts').findOne({ _id: saved.attempt_id })
      if (!old || old.state !== 'pending') return json({ error: 'This payment is already being processed. Check your order status instead of paying again.' }, 409)
    }
    const settings = await store.collection('restaurant_settings').findOne({ _id: 1 })
    if (settings?.ordering_paused === 1) return json({error:'Kitchen is closed. Pickup orders are temporarily unavailable.'},503)
    if (!settings || settings.ordering_paused !== 0 || !await store.heartbeatConnected()) return json({ error: 'Test checkout is paused. Keep the kitchen dashboard signed in and connected, and bring the kitchen online.' }, 503)
    prepMinutes(settings)
    if (!saved) {
      const orderId = crypto.randomUUID()
      const attemptId = crypto.randomUUID()
      const number = `TEST-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
      const expires = new Date(Date.now() + 8 * 3600000).toISOString()
      const created = new Date().toISOString()
      try {
        await store.transaction(async tx => {
          await store.collection('orders').insertOne({ _id: orderId, id: orderId, order_number: number, customer_name: details.name, customer_phone: details.mobile, customer_email: details.email, customer_key: customerKey(details.email), pickup_type: 'asap', selected_window_start: null, selected_window_end: null, subtotal_cents: quote.subtotalCents, tax_cents: quote.taxCents, total_cents: quote.totalCents, is_test: 1, payment_state: 'pending', kitchen_status: null, requested_ready_at: null, accepted_at: null, created_at: created, updated_at: created }, { session: tx })
          await store.collection('payment_attempts').insertOne({ _id: attemptId, id: attemptId, order_id: orderId, purpose: 'initial_order', amount_cents: quote.totalCents, state: 'pending', stripe_checkout_session_id: null, stripe_payment_intent_id: null, created_at: created, updated_at: created }, { session: tx })
          await store.collection('test_checkout_requests').insertOne({ _id: tokenHash, token_hash: tokenHash, request_hash: requestHash, order_id: orderId, attempt_id: attemptId, expires_at: expires }, { session: tx })
          for (const line of quote.lines) {
            const id = crypto.randomUUID()
            await store.collection('payment_attempt_lines').insertOne({ _id: id, id, payment_attempt_id: attemptId, menu_item_id: line.id, item_name_snapshot: line.name, selected_options_json: JSON.stringify(line.selectedOptions), quantity: line.quantity, unit_price_cents: line.unitPriceCents, line_total_cents: line.lineTotalCents }, { session: tx })
          }
        })
      } catch {
        const concurrent = await store.collection('test_checkout_requests').findOne({ _id: tokenHash })
        if (!concurrent || concurrent.request_hash !== requestHash) throw new Error('Pending checkout not persisted')
      }
      saved = await store.collection('test_checkout_requests').findOne({ _id: tokenHash })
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
        ...quote.lines.map(line => ({ quantity: line.quantity, price_data: { currency: 'cad', unit_amount: line.unitPriceCents, product_data: { name: [line.name, ...line.selectedOptions.filter(option => !option.startsWith('Special instructions: '))].join(' · ') } } })),
        { quantity: 1, price_data: { currency: 'cad', unit_amount: quote.taxCents, product_data: { name: 'Ontario HST (13%)' } } },
      ],
    }, saved.attempt_id)
    if (session.livemode !== false || session.status !== 'open' || !session.url || new URL(session.url).origin !== 'https://checkout.stripe.com') throw new Error('Invalid test checkout')
    const written = await store.collection('payment_attempts').updateOne({ _id: saved.attempt_id, state: 'pending', $or: [{ stripe_checkout_session_id: null }, { stripe_checkout_session_id: session.id }] }, { $set: { stripe_checkout_session_id: session.id } })
    if (written.matchedCount !== 1) throw new Error('Session link not persisted')
    return json({ url: session.url, testMode: true })
  } catch { return json({ error: 'Test checkout could not be safely prepared. No order is confirmed. Retry from this screen; do not start a second payment.' }, 503) }
}
