import { loyaltyProjection, withCustomerLoyalty } from './customerLoyalty.ts'
import { json } from './testEnvironment.ts'

// Called only after kitchenApi verifies the local environment and staff session.
export async function kitchenHistory(request: Request, db: D1Database): Promise<Response> {
  const url = new URL(request.url)
  if (url.pathname === '/api/kitchen/history') {
    const search = (url.searchParams.get('q') ?? '').trim()
    const pageText = url.searchParams.get('page') ?? '0'
    if (search.length > 100 || !/^\d{1,6}$/.test(pageText)) return json({ error: 'Invalid history search or page.' }, 400)
    const page = Number(pageText)
    const rows = await db.prepare(`SELECT id, order_number, customer_name, created_at, requested_ready_at, payment_state, kitchen_status, total_cents, ${loyaltyProjection}
      FROM orders o WHERE is_test = 1 AND (? = '' OR instr(lower(order_number), lower(?)) > 0 OR instr(lower(customer_name), lower(?)) > 0
      OR instr(customer_phone, ?) > 0 OR instr(lower(customer_email), lower(?)) > 0)
      ORDER BY julianday(created_at) DESC, id DESC LIMIT 26 OFFSET ?`).bind(search, search, search, search, search, page * 25).all()
    if (!rows.success) throw new Error('History read failed')
    return json({ orders: rows.results.slice(0, 25).map(withCustomerLoyalty), hasMore: rows.results.length > 25, page })
  }
  const id = decodeURIComponent(url.pathname.slice('/api/kitchen/history/'.length))
  if (!id || id.length > 128) return json({ error: 'Invalid order reference.' }, 400)
  const order = await db.prepare(`SELECT id, order_number, customer_name, customer_phone, customer_email, pickup_type,
    selected_window_start, selected_window_end, payment_state, kitchen_status, subtotal_cents, tax_cents, total_cents,
    requested_ready_at, accepted_at AS payment_verified_at, created_at, updated_at, ${loyaltyProjection} FROM orders o WHERE id = ? AND is_test = 1`).bind(id).first()
  if (!order) return json({ error: 'Test order not found.' }, 404)
  const lines = await db.prepare(`SELECT id, item_name_snapshot, selected_options_json, quantity, unit_price_cents, line_total_cents, created_at
    FROM order_lines WHERE order_id = ? ORDER BY created_at, id`).bind(id).all()
  const payments = await db.prepare(`SELECT id, purpose, state, amount_cents, stripe_checkout_session_id, stripe_payment_intent_id, created_at, updated_at
    FROM payment_attempts WHERE order_id = ? ORDER BY created_at, id`).bind(id).all()
  const attemptLines = await db.prepare(`SELECT l.id, l.payment_attempt_id, l.item_name_snapshot, l.selected_options_json, l.quantity, l.unit_price_cents, l.line_total_cents
    FROM payment_attempt_lines l JOIN payment_attempts p ON p.id = l.payment_attempt_id WHERE p.order_id = ? ORDER BY p.created_at, l.id`).bind(id).all()
  const events = await db.prepare(`SELECT id, previous_status, new_status, actor_type, created_at FROM order_status_events
    WHERE order_id = ? ORDER BY julianday(created_at), CASE new_status WHEN 'new' THEN 0 WHEN 'preparing' THEN 1 WHEN 'ready' THEN 2 ELSE 3 END, id`).bind(id).all()
  if (![lines, payments, attemptLines, events].every(result => result.success)) throw new Error('Order detail read failed')
  return json({ order: withCustomerLoyalty(order), lines: lines.results, payments: payments.results, attemptLines: attemptLines.results, events: events.results })
}
