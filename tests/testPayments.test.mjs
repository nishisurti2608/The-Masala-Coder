import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import Stripe from 'stripe'
import { testPayments } from '../worker/testPayments.ts'
import { kitchenApi } from '../worker/kitchen.ts'
import { passwordHash } from '../worker/password.ts'

const schema = await Promise.all(['0001_initial_schema.sql','0002_menu_snapshot.sql','0003_local_payment_test.sql','0004_kitchen_credentials.sql'].map(name => readFile(`migrations/${name}`, 'utf8')))
const base = 'http://127.0.0.1:5174'
const token = 'a'.repeat(64)
const contact = { name: 'Test Guest', mobile: '4165550100', email: 'guest@example.test' }
const access = 'test5' // Synthetic five-character minimum; never a real account password.
function req(path, body, cookie) {
  return new Request(`${base}${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json', Origin: base }), ...(cookie ? { Cookie: cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
}
const body = () => ({ token, contact, pickupType: 'asap', items: [{ id: 'paneer-royal', quantity: 1 }] })
async function fixture(t) {
  const sql = new DatabaseSync(':memory:'); t.after(() => sql.close())
  schema.forEach(source => sql.exec(source))
  const flags = { failAfter: null, failRead: false }
  function prepare(query, values = []) {
    const execute = () => {
      const result = sql.prepare(query).run(...values)
      return { success: true, meta: { changes: Number(result.changes) } }
    }
    return { bind: (...args) => prepare(query, args), async first() { if (flags.failRead) throw new Error('Synthetic read failure'); return sql.prepare(query).get(...values) ?? null }, async all() { if (flags.failRead) throw new Error('Synthetic read failure'); return { success: true, results: sql.prepare(query).all(...values) } }, async run() { return execute() }, execute }
  }
  const db = { prepare, async batch(statements) {
    sql.exec('BEGIN')
    try {
      const results = statements.map((statement, i) => {
        if (flags.failAfter === i) { flags.failAfter = null; throw new Error('Synthetic mid-transaction failure') }
        return statement.execute()
      })
      sql.exec('COMMIT'); return results
    } catch (error) { sql.exec('ROLLBACK'); throw error }
  } }
  const env = { DB: db, LOCAL_TEST_ENABLED: 'true', STRIPE_TEST_SECRET_KEY: 'sk_test_fixture', STRIPE_TEST_WEBHOOK_SECRET: 'whsec_fixture' }
  sql.prepare('INSERT INTO admin_credentials (id,username,password_hash,credential_version) VALUES (1,?,?,?)').run('admin', await passwordHash(access), 'fixture-v1')
  const sessions = new Map(); const requests = new Map(); let retrieves = 0
  const sdk = new Stripe('sk_test_fixture')
  const gateway = {
    async create(params, key) {
      if (requests.has(key)) assert.deepEqual(params, requests.get(key), 'Stripe idempotency parameters must be stable')
      else requests.set(key, structuredClone(params))
      const id = `cs_test_${key}`
      if (!sessions.has(id)) sessions.set(id, { id, object: 'checkout.session', livemode: false, mode: 'payment', status: 'open', payment_status: 'unpaid', currency: 'cad', amount_total: params.line_items.reduce((sum, line) => sum + line.quantity * line.price_data.unit_amount, 0), metadata: params.metadata, payment_intent: 'pi_fixture', url: 'https://checkout.stripe.com/c/pay/cs_test_fixture' })
      return sessions.get(id)
    },
    async retrieve(id) { retrieves++; if (!sessions.has(id)) throw new Error('No Stripe session'); return sessions.get(id) },
    async verify(raw, signature, secret) { return sdk.webhooks.constructEventAsync(raw, signature, secret, 300, Stripe.createSubtleCryptoProvider()) },
  }
  const payment = request => testPayments(request, env, gateway)
  const checkout = () => payment(req('/api/test/checkout', body()))
  async function webhook(session, options = {}) {
    const payload = JSON.stringify({ id: options.id ?? 'evt_fixture', object: 'event', type: 'checkout.session.completed', livemode: options.live ?? false, data: { object: { id: session.id } } })
    const signature = sdk.webhooks.generateTestHeaderString({ payload, secret: options.secret ?? env.STRIPE_TEST_WEBHOOK_SECRET, timestamp: options.timestamp })
    return payment(new Request(`${base}/api/stripe/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signature }, body: payload }))
  }
  const count = table => sql.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count
  const connect = () => sql.prepare('INSERT INTO dashboard_heartbeats (id,last_seen_at) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET last_seen_at=excluded.last_seen_at').run(new Date().toISOString())
  async function signIn() {
    const response = await kitchenApi(req('/api/kitchen/login', { username: 'admin', password: access }), env)
    assert.equal(response.status, 200)
    assert.ok(response.headers.get('set-cookie').includes('HttpOnly'))
    return response.headers.get('set-cookie').split(';')[0]
  }
  return { sql, flags, env, gateway, sessions, requests, payment, checkout, webhook, count, connect, signIn, retrieves: () => retrieves }
}

test('FR-021/022: redirects and pending checkouts never create kitchen orders; verified test payments do once', async t => {
  const f = await fixture(t); f.connect()
  const first = await f.checkout(); assert.equal(first.status, 200)
  assert.equal([...f.requests.values()][0].success_url, `${base}/#payment/${token}`, 'Stripe returns directly to this checkout tracker')
  assert.equal(f.count('orders'), 1); assert.equal(f.count('order_lines'), 0)
  assert.equal(f.sql.prepare('SELECT payment_state,kitchen_status,total_cents FROM orders').get().payment_state, 'pending')
  const cookie = await f.signIn()
  assert.deepEqual((await (await kitchenApi(req('/api/kitchen/orders', undefined, cookie), f.env)).json()).orders, [])
  const waiting = await (await f.payment(req('/api/test/order-status', { token }))).json()
  assert.equal(waiting.verified, false)
  assert.equal((await f.checkout()).status, 200); assert.equal(f.count('orders'), 1)
  const session = [...f.sessions.values()][0]; session.status = 'complete'; session.payment_status = 'paid'
  assert.equal((await f.webhook(session)).status, 200)
  assert.equal((await f.webhook(session)).status, 200)
  assert.equal(f.count('order_lines'), 1); assert.equal(f.count('stripe_events'), 1)
  const confirmed = await (await f.payment(req('/api/test/order-status', { token }))).json()
  assert.equal(confirmed.verified, true)
  const kitchen = await (await kitchenApi(req('/api/kitchen/orders', undefined, cookie), f.env)).json()
  assert.equal(kitchen.orders.length, 1); assert.equal(kitchen.orders[0].total_cents, 1016)
  assert.ok(!JSON.stringify(kitchen).includes('guest@example.test'))
  assert.equal(f.sql.prepare('SELECT is_test FROM orders').get().is_test, 1)
})

test('FR-021/NFR-007: invalid or stale signatures, live, unpaid, wrong amount/currency/session/metadata events cannot confirm', async t => {
  const f = await fixture(t); f.connect(); await f.checkout()
  const session = [...f.sessions.values()][0]; session.status = 'complete'; session.payment_status = 'paid'
  assert.equal((await f.webhook(session, { secret: 'wrong-secret' })).status, 400)
  assert.equal((await f.webhook(session, { timestamp: Math.floor(Date.now() / 1000) - 600 })).status, 400)
  assert.equal((await f.webhook(session, { live: true })).status, 400)
  for (const [key, value] of [['livemode',true],['payment_status','unpaid'],['currency','usd'],['amount_total',1],['metadata',{ order_id:'forged',attempt_id:session.metadata.attempt_id }],['id','cs_test_wrong']]) {
    const old = session[key]; session[key] = value
    assert.notEqual((await f.webhook(session, { id: `evt_${key}` })).status, 200)
    session[key] = old
  }
  assert.equal(f.sql.prepare('SELECT payment_state FROM orders').get().payment_state, 'pending')
  assert.equal(f.count('order_lines'), 0); assert.equal(f.count('stripe_events'), 0)
})

test('NFR-007: a database failure rolls back payment and ticket writes; event retry safely recovers', async t => {
  const f = await fixture(t); f.connect(); await f.checkout()
  const session = [...f.sessions.values()][0]; session.status = 'complete'; session.payment_status = 'paid'
  f.flags.failAfter = 2
  assert.equal((await f.webhook(session)).status, 503)
  assert.equal(f.sql.prepare('SELECT payment_state FROM orders').get().payment_state, 'pending')
  assert.equal(f.sql.prepare('SELECT state FROM payment_attempts').get().state, 'pending')
  assert.equal(f.count('order_lines'), 0); assert.equal(f.count('stripe_events'), 0)
  assert.equal((await f.webhook(session)).status, 200)
  assert.equal(f.count('order_lines'), 1)
})

test('FR-043/044: authenticated status transitions persist and repeated payment events cannot reset preparing/ready', async t => {
  const f = await fixture(t); f.connect(); await f.checkout(); const cookie = await f.signIn()
  const session = [...f.sessions.values()][0]; session.status = 'complete'; session.payment_status = 'paid'; await f.webhook(session)
  const id = f.sql.prepare('SELECT id FROM orders').get().id
  assert.equal((await kitchenApi(req('/api/kitchen/status', { id,status:'ready' }, cookie), f.env)).status, 409)
  for (const status of ['preparing','ready','picked_up']) {
    assert.equal((await kitchenApi(req('/api/kitchen/status', { id,status }, cookie), f.env)).status, 200)
    await f.webhook(session, { id: `evt_again_${status}` })
    assert.equal(f.sql.prepare('SELECT kitchen_status FROM orders').get().kitchen_status, status)
  }
  assert.equal(f.count('order_lines'), 1)
  assert.equal(f.count('order_status_events'), 4)
  assert.equal((await (await kitchenApi(req('/api/kitchen/orders', undefined, cookie), f.env)).json()).orders.length, 0)
})

test('NFR-006: disconnected/stale kitchen and pause block new checkout; an in-flight paid order survives disconnect', async t => {
  const f = await fixture(t)
  assert.equal((await f.checkout()).status, 503); assert.equal(f.count('orders'), 0)
  f.connect()
  f.sql.prepare('UPDATE dashboard_heartbeats SET last_seen_at=?').run(new Date(Date.now()-91000).toISOString())
  assert.equal((await f.checkout()).status, 503)
  f.connect(); f.sql.exec('UPDATE restaurant_settings SET ordering_paused=1')
  assert.equal((await f.checkout()).status, 503); assert.equal(f.count('orders'), 0)
  f.sql.exec('UPDATE restaurant_settings SET ordering_paused=0'); await f.checkout()
  f.sql.exec('DELETE FROM dashboard_heartbeats')
  const session = [...f.sessions.values()][0]; session.status='complete'; session.payment_status='paid'
  assert.equal((await f.webhook(session)).status, 200)
  const cookie=await f.signIn()
  assert.equal((await (await kitchenApi(req('/api/kitchen/orders', undefined, cookie), f.env)).json()).orders.length, 1)
  assert.equal((await f.payment(req('/api/test/checkout', { ...body(),token:'b'.repeat(64) }))).status, 503)
})

test('NFR-003: kitchen requires username/password/session, rejects cross-origin writes, throttles guesses, and logs out', async t => {
  const f=await fixture(t)
  assert.equal((await kitchenApi(req('/api/kitchen/orders'), f.env)).status,401)
  assert.equal((await kitchenApi(new Request(`${base}/api/kitchen/login`,{method:'POST'}),f.env)).status,403)
  for(let i=0;i<5;i++) assert.equal((await kitchenApi(req('/api/kitchen/login',{username:'admin',password:'wrong-password-value'}),f.env)).status,401)
  assert.equal((await kitchenApi(req('/api/kitchen/login',{username:'admin',password:access}),f.env)).status,429)
  f.sql.exec('DELETE FROM kitchen_login_attempts')
  const cookie=await f.signIn()
  assert.equal((await kitchenApi(req('/api/kitchen/heartbeat',{},cookie),f.env)).status,200)
  assert.equal((await kitchenApi(req('/api/kitchen/logout',{},cookie),f.env)).status,200)
  assert.equal((await kitchenApi(req('/api/kitchen/orders',undefined,cookie),f.env)).status,401)
  assert.equal(f.count('dashboard_heartbeats'),0)
})

test('Test environment rejects live keys, non-loopback access, mismatched idempotency requests, and invalid guest data', async t => {
  const f=await fixture(t);f.connect()
  f.env.STRIPE_TEST_SECRET_KEY='sk_live_fixture'
  assert.equal((await f.checkout()).status,503);assert.equal(f.count('orders'),0)
  f.env.STRIPE_TEST_SECRET_KEY='sk_test_fixture'
  assert.equal((await f.payment(new Request('https://example.com/api/test/readiness'))).status,503)
  assert.equal((await f.payment(req('/api/test/checkout',{...body(),contact:{...contact,email:'bad'}}))).status,400)
  assert.equal((await f.payment(req('/api/test/checkout',{...body(),pickupType:'scheduled'}))).status,400)
  await f.checkout()
  assert.equal((await f.payment(req('/api/test/checkout',{...body(),contact:{...contact,name:'Changed'}}))).status,409)
  assert.equal((await f.payment(req('/api/test/order-status',{token:'b'.repeat(64)}))).status,404)
  assert.equal(f.count('orders'),1)
})

test('Owner-approved manual availability: no midnight, opening-hours, Sunday or DST cutoff; manual pause still blocks checkout', async t => {
  t.mock.timers.enable({apis:['Date']})
  for(const iso of [
    '2026-10-22T04:30:00Z','2026-10-22T04:30:01Z','2026-10-22T05:00:00Z','2026-10-22T13:59:59Z',
    '2026-10-25T14:59:59Z','2026-11-01T05:30:00Z','2026-11-01T06:30:00Z',
  ]) {
    t.mock.timers.setTime(Date.parse(iso))
    const f=await fixture(t);f.connect()
    const readiness=await (await testPayments(req('/api/test/readiness'),f.env,f.gateway)).json()
    assert.equal(readiness.acceptingAsap,true,iso)
    assert.equal((await testPayments(req('/api/test/checkout',body()),f.env,f.gateway)).status,200,iso)
  }
  t.mock.timers.setTime(Date.parse('2026-10-22T04:45:00Z'))
  const f=await fixture(t);f.connect()
  f.sql.exec('UPDATE restaurant_settings SET ordering_paused=1 WHERE id=1')
  assert.equal((await testPayments(req('/api/test/checkout',body()),f.env,f.gateway)).status,503)
  assert.equal((await (await testPayments(req('/api/test/readiness'),f.env,f.gateway)).json()).orderingPaused,true)
})


test('NFR-007: a missing item snapshot cannot produce a paid kitchen ticket', async t => {
  const f = await fixture(t); f.connect(); await f.checkout()
  const session = [...f.sessions.values()][0]; session.status = 'complete'; session.payment_status = 'paid'
  f.sql.exec('DELETE FROM payment_attempt_lines')
  assert.equal((await f.webhook(session)).status, 503)
  assert.equal(f.count('order_lines'), 0)
  assert.equal(f.count('stripe_events'), 0)
  assert.equal(f.sql.prepare('SELECT payment_state FROM orders').get().payment_state, 'pending')
})

test('FR-043/NFR-003: wrong username fails; password rotation and expiry revoke access; storage failures fail closed', async t => {
  const f = await fixture(t)
  assert.equal((await kitchenApi(req('/api/kitchen/login', { username: 'wrong', password: access }), f.env)).status, 401)
  const cookie = await f.signIn()
  assert.equal((await kitchenApi(req('/api/kitchen/orders', undefined, cookie), f.env)).status, 200)
  f.sql.exec("UPDATE admin_sessions SET expires_at = '2000-01-01T00:00:00.000Z'")
  assert.equal((await kitchenApi(req('/api/kitchen/orders', undefined, cookie), f.env)).status, 401)
  const newer = await f.signIn()
  f.sql.exec("UPDATE admin_credentials SET credential_version = 'rotated'")
  assert.equal((await kitchenApi(req('/api/kitchen/orders', undefined, newer), f.env)).status, 401)
  assert.equal((await kitchenApi(req('/api/kitchen/heartbeat', {}, newer), f.env)).status, 401)
  f.flags.failAfter = 2
  assert.equal((await kitchenApi(req('/api/kitchen/login', { username: 'admin', password: access }), f.env)).status, 503)
  f.sql.exec('DELETE FROM admin_credentials')
  assert.equal((await kitchenApi(req('/api/kitchen/orders', undefined, newer), f.env)).status, 401)
  assert.equal((await kitchenApi(req('/api/kitchen/login', { username: 'admin', password: access }), f.env)).status, 503)
})


test('FR-040/043, NFR-003/006: protected history retains picked-up and pending records with contact, items, payment references and audit times', async t => {
  const f = await fixture(t); f.connect(); await f.checkout()
  assert.equal((await kitchenApi(req('/api/kitchen/history'), f.env)).status, 401)
  const cookie = await f.signIn()
  const session = [...f.sessions.values()][0]; session.status = 'complete'; session.payment_status = 'paid'; await f.webhook(session)
  const id = f.sql.prepare('SELECT id FROM orders').get().id
  for (const status of ['preparing', 'ready', 'picked_up']) assert.equal((await kitchenApi(req('/api/kitchen/status', { id, status }, cookie), f.env)).status, 200)
  assert.equal((await (await kitchenApi(req('/api/kitchen/orders', undefined, cookie), f.env)).json()).orders.length, 0)
  const response = await kitchenApi(req('/api/kitchen/history?q=guest%40example.test', undefined, cookie), f.env)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const list = await response.json()
  assert.equal(list.orders.length, 1); assert.equal(list.orders[0].kitchen_status, 'picked_up')
  const detail = await (await kitchenApi(req(`/api/kitchen/history/${id}`, undefined, cookie), f.env)).json()
  assert.equal(detail.order.customer_email, contact.email); assert.equal(detail.order.customer_phone, contact.mobile)
  assert.equal(detail.order.total_cents, 1016); assert.ok(detail.order.created_at); assert.ok(detail.order.payment_verified_at)
  assert.deepEqual(detail.events.map(event => event.new_status), ['new', 'preparing', 'ready', 'picked_up'])
  assert.ok(detail.events.every(event => event.created_at))
  assert.equal(detail.lines[0].item_name_snapshot, 'Paneer Royal Burger')
  assert.equal(detail.payments[0].stripe_checkout_session_id, session.id)
  assert.equal(detail.payments[0].stripe_payment_intent_id, 'pi_fixture')
  assert.ok(!JSON.stringify(detail).includes('token_hash')); assert.ok(!JSON.stringify(detail).includes('password_hash'))
  assert.equal((await kitchenApi(req(`/api/kitchen/history/${id}`), f.env)).status, 401)
  assert.equal((await kitchenApi(req('/api/kitchen/history/missing', undefined, cookie), f.env)).status, 404)
  const pendingResponse = await f.payment(req('/api/test/checkout', { ...body(), token: 'b'.repeat(64) }))
  assert.equal(pendingResponse.status, 200)
  const pendingId = f.sql.prepare("SELECT id FROM orders WHERE payment_state='pending'").get().id
  const pending = await (await kitchenApi(req(`/api/kitchen/history/${pendingId}`, undefined, cookie), f.env)).json()
  assert.equal(pending.order.kitchen_status, null); assert.equal(pending.lines.length, 0); assert.equal(pending.attemptLines.length, 1)
  assert.equal(pending.payments[0].state, 'pending'); assert.equal(f.count('order_lines'), 1)
})

test('NFR-003/007: history is paginated, treats searches literally, excludes non-test data and fails closed', async t => {
  const f = await fixture(t); const cookie = await f.signIn()
  const insert = f.sql.prepare(`INSERT INTO orders (id,order_number,customer_name,customer_phone,customer_email,pickup_type,is_test,created_at) VALUES (?,?,?,?,?,'asap',?,?)`)
  for (let i = 0; i < 27; i++) insert.run(`fixture-${i}`, `TEST-HISTORY-${i}`, 'History Guest', '4165550100', 'history@example.test', 1, `2026-10-21T12:00:${String(i).padStart(2,'0')}Z`)
  insert.run('private-live', 'LIVE-HIDDEN', 'Hidden Guest', '4165550199', 'hidden@example.test', 0, '2026-10-22T12:00:00Z')
  const first = await (await kitchenApi(req('/api/kitchen/history', undefined, cookie), f.env)).json()
  const next = await (await kitchenApi(req('/api/kitchen/history?page=1', undefined, cookie), f.env)).json()
  assert.equal(first.orders.length, 25); assert.equal(first.hasMore, true)
  assert.equal(next.orders.length, 2); assert.equal(next.hasMore, false)
  assert.equal(new Set([...first.orders, ...next.orders].map(order => order.id)).size, 27)
  assert.equal((await kitchenApi(req('/api/kitchen/history/private-live', undefined, cookie), f.env)).status, 404)
  for (const search of ["%' OR 1=1 --", '_', 'Hidden Guest']) {
    const data = await (await kitchenApi(req(`/api/kitchen/history?q=${encodeURIComponent(search)}`, undefined, cookie), f.env)).json()
    assert.equal(data.orders.length, 0)
  }
  for (const path of ['/api/kitchen/history?page=-1', '/api/kitchen/history?page=no', `/api/kitchen/history?q=${'x'.repeat(101)}`]) assert.equal((await kitchenApi(req(path, undefined, cookie), f.env)).status, 400)
  f.flags.failRead = true
  const failed = await kitchenApi(req('/api/kitchen/history', undefined, cookie), f.env)
  assert.equal(failed.status, 503); assert.ok(!JSON.stringify(await failed.json()).includes('history@example.test'))
  f.flags.failRead = false
  await kitchenApi(req('/api/kitchen/logout', {}, cookie), f.env)
  assert.equal((await kitchenApi(req('/api/kitchen/history', undefined, cookie), f.env)).status, 401)
})

test('Owner loyalty rule: badge begins with sixth distinct verified paid order, matched by email, isolated from unpaid/refunded and other environments', async t => {
  const f = await fixture(t); f.connect(); await f.checkout(); const cookie = await f.signIn()
  const id = f.sql.prepare('SELECT id FROM orders').get().id
  const insert = f.sql.prepare(`INSERT INTO orders (id,order_number,customer_name,customer_phone,customer_email,pickup_type,is_test,payment_state,kitchen_status) VALUES (?,?,?,'4165550100',?,'asap',?,?,?)`)
  for (let i = 0; i < 5; i++) insert.run(`loyal-${i}`, `TEST-LOYAL-${i}`, `Guest name ${i}`, i % 2 ? ' GUEST@EXAMPLE.TEST ' : contact.email, 1, 'paid', 'picked_up')
  for (const [suffix, email, testMode, state] of [['unpaid',contact.email,1,'pending'], ['refund',contact.email,1,'refunded'], ['other-email','other@example.test',1,'paid'], ['other-environment',contact.email,0,'paid']]) insert.run(`ignored-${suffix}`, `TEST-IGNORED-${suffix}`, contact.name, email, testMode, state, null)
  let detail = await (await kitchenApi(req(`/api/kitchen/history/${id}`, undefined, cookie), f.env)).json()
  assert.equal(detail.order.customer_paid_order_count, 5); assert.equal(detail.order.is_loyal_customer, false)
  const session = [...f.sessions.values()][0]; session.status = 'complete'; session.payment_status = 'paid'
  await f.webhook(session); await f.webhook(session)
  const queue = await (await kitchenApi(req('/api/kitchen/orders', undefined, cookie), f.env)).json()
  assert.equal(queue.orders.length, 1); assert.equal(queue.orders[0].customer_paid_order_count, 6); assert.equal(queue.orders[0].is_loyal_customer, true)
  assert.ok(!JSON.stringify(queue.orders).includes(contact.email), 'Queue badge does not expose the matching email')
  detail = await (await kitchenApi(req(`/api/kitchen/history/${id}`, undefined, cookie), f.env)).json()
  assert.equal(detail.order.customer_paid_order_count, 6); assert.equal(detail.order.is_loyal_customer, true)
  const history = await (await kitchenApi(req('/api/kitchen/history', undefined, cookie), f.env)).json()
  assert.equal(history.orders.find(order => order.id === id).is_loyal_customer, true)
  assert.equal(history.orders.find(order => order.id === 'ignored-other-email').is_loyal_customer, false)
})

test('FR-010/021: flavours and spice are saved before payment and preserved on verified kitchen tickets', async t => {
  const f = await fixture(t); f.connect()
  const payload = { ...body(), items: [{ id: 'pop', choice: 'Diet Coke', quantity: 1 }, { id: 'pop', choice: 'Fanta', quantity: 1 }, { id: 'pav-bhaji', choice: 'Spicy', quantity: 1 }] }
  assert.equal((await f.payment(req('/api/test/checkout', payload))).status, 200)
  const options = table => f.sql.prepare(`SELECT selected_options_json FROM ${table} ORDER BY selected_options_json`).all().map(line => JSON.parse(line.selected_options_json))
  assert.deepEqual(options('payment_attempt_lines'), [['Diet Coke'], ['Fanta'], ['Spicy']])
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM order_lines').get().n, 0)
  const session = [...f.sessions.values()][0]; session.status = 'complete'; session.payment_status = 'paid'
  assert.equal((await f.webhook(session)).status, 200)
  assert.deepEqual(options('order_lines'), [['Diet Coke'], ['Fanta'], ['Spicy']])
  const changed = { ...payload, items: payload.items.map((line, i) => i === 0 ? { ...line, choice: 'Coke Classic' } : line) }
  assert.equal((await f.payment(req('/api/test/checkout', changed))).status, 409)
})

test('FR-010/021: kitchen instructions and Swaminarayan are persisted before payment and appear only on verified tickets', async t => {
  const f = await fixture(t); f.connect()
  const payload = { ...body(), items: [{ id: 'samosa-two', swaminarayan: true, instructions: 'Pack separately <please>', quantity: 1 }] }
  assert.equal((await f.payment(req('/api/test/checkout', payload))).status, 200)
  const expected = ['Swaminarayan', 'Special instructions: Pack separately <please>']
  assert.deepEqual(JSON.parse(f.sql.prepare('SELECT selected_options_json FROM payment_attempt_lines').get().selected_options_json), expected)
  const productNames = [...f.requests.values()][0].line_items.map(line => line.price_data.product_data.name)
  assert.ok(productNames.some(name => name.includes('Swaminarayan')))
  assert.ok(productNames.every(name => !name.includes('Pack separately')))
  assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM order_lines').get().n, 0)
  const changed = { ...payload, items: [{ ...payload.items[0], instructions: 'Different note' }] }
  assert.equal((await f.payment(req('/api/test/checkout', changed))).status, 409)
  const session = [...f.sessions.values()][0]; session.status = 'complete'; session.payment_status = 'paid'
  assert.equal((await f.webhook(session)).status, 200)
  assert.deepEqual(JSON.parse(f.sql.prepare('SELECT selected_options_json FROM order_lines').get().selected_options_json), expected)
})
