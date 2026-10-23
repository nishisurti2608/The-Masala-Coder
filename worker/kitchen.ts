import { boundedJson, hash, json, localEnabled, sameOrigin } from './testEnvironment.ts'
import { loyaltyProjection, withCustomerLoyalty } from './customerLoyalty.ts'
import { kitchenHistory } from './kitchenHistory.ts'
import { validUsername, verifyPassword } from './password.ts'
import type { TestEnv } from './testEnvironment.ts'

export async function adminSession(request: Request, env: TestEnv): Promise<boolean> {
  const token = /(?:^|;\s*)tmc_kitchen=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('cookie') ?? '')?.[1]
  if (!token) return false
  const row = await env.DB.prepare("SELECT s.id FROM admin_sessions s JOIN admin_credentials c ON c.id = 1 AND c.credential_version = s.credential_version WHERE c.credential_version != '' AND s.token_hash = ? AND s.expires_at > ?").bind(await hash(token), new Date().toISOString()).first()
  return !!row
}

export async function kitchenApi(request: Request, env: TestEnv): Promise<Response> {
  if (!localEnabled(request, env)) return json({ error: 'Local kitchen testing is not enabled.' }, 503)
  const path = new URL(request.url).pathname
  if (request.method !== 'GET' && !sameOrigin(request)) return json({ error: 'Use the local kitchen page.' }, 403)
  try {
    if (path === '/api/kitchen/login' && request.method === 'POST') {
      const credential = await env.DB.prepare('SELECT username, password_hash, credential_version FROM admin_credentials WHERE id = 1').first<{ username: string; password_hash: string; credential_version: string }>()
      if (!credential?.credential_version) return json({ error: 'Run npm run setup:kitchen in the project terminal to create your kitchen account.' }, 503)
      const cutoff = new Date(Date.now() - 15 * 60000).toISOString()
      const admitted = await env.DB.prepare('INSERT INTO kitchen_login_attempts (attempted_at) SELECT ? WHERE (SELECT COUNT(*) FROM kitchen_login_attempts WHERE attempted_at > ?) < 5').bind(new Date().toISOString(), cutoff).run()
      if (admitted.meta.changes !== 1) return json({ error: 'Too many sign-in attempts. Wait 15 minutes.' }, 429)
      const body = await boundedJson(request, 4096)
      const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
      const password = typeof body.password === 'string' ? body.password : ''
      const matches = await verifyPassword(password, credential.password_hash)
      if (!validUsername(username) || username !== credential.username || !matches) return json({ error: 'Username or password not recognised.' }, 401)
      const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
      const expires = new Date(Date.now() + 8 * 3600000).toISOString()
      const saved = await env.DB.batch([
        env.DB.prepare('DELETE FROM kitchen_login_attempts'),
        env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(new Date().toISOString()),
        env.DB.prepare('INSERT INTO admin_sessions (id, token_hash, expires_at, credential_version) SELECT ?, ?, ?, credential_version FROM admin_credentials WHERE id = 1 AND credential_version = ?').bind(crypto.randomUUID(), await hash(token), expires, credential.credential_version),
      ])
      if (saved[2].meta.changes !== 1) return json({ error: 'Account changed. Sign in again.' }, 401)
      return json({ signedIn: true }, 200, { 'Set-Cookie': `tmc_kitchen=${token}; HttpOnly; SameSite=Strict; Path=/api/kitchen; Max-Age=28800` })
    }
    if (!await adminSession(request, env)) return json({ error: 'Sign in to the kitchen dashboard.' }, 401)
    if (request.method === 'GET' && (path === '/api/kitchen/history' || path.startsWith('/api/kitchen/history/'))) return await kitchenHistory(request, env.DB)
    if (path === '/api/kitchen/logout' && request.method === 'POST') {
      const token = /tmc_kitchen=([a-f0-9]{64})/.exec(request.headers.get('cookie') ?? '')![1]
      await env.DB.batch([
        env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(await hash(token)),
        env.DB.prepare('DELETE FROM dashboard_heartbeats WHERE id = 1'),
      ])
      return json({ signedIn: false }, 200, { 'Set-Cookie': 'tmc_kitchen=; HttpOnly; SameSite=Strict; Path=/api/kitchen; Max-Age=0' })
    }
    if (path === '/api/kitchen/heartbeat' && request.method === 'POST') {
      await env.DB.prepare('INSERT INTO dashboard_heartbeats (id, last_seen_at) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET last_seen_at = excluded.last_seen_at').bind(new Date().toISOString()).run()
      return json({ connected: true })
    }
    if (path === '/api/kitchen/orders' && request.method === 'GET') {
      const orders = await env.DB.prepare(`SELECT id, order_number, customer_name, total_cents, kitchen_status, requested_ready_at, accepted_at, ${loyaltyProjection} FROM orders o
        WHERE is_test = 1 AND payment_state = 'paid' AND kitchen_status IN ('new','preparing','ready')
        AND (pickup_type = 'asap' OR selected_window_start <= ?) ORDER BY created_at`).bind(new Date().toISOString()).all()
      const lines = await env.DB.prepare(`SELECT l.order_id, l.item_name_snapshot, l.quantity, l.selected_options_json FROM order_lines l
        JOIN orders o ON o.id = l.order_id WHERE o.is_test = 1 AND o.payment_state = 'paid' AND o.kitchen_status IN ('new','preparing','ready')
        AND (o.pickup_type = 'asap' OR o.selected_window_start <= ?) ORDER BY l.created_at`).bind(new Date().toISOString()).all()
      const settings = await env.DB.prepare('SELECT ordering_paused FROM restaurant_settings WHERE id = 1').first()
      if (!orders.success || !lines.success || !settings) throw new Error('Read failed')
      return json({ orders: orders.results.map(withCustomerLoyalty), lines: lines.results, orderingPaused: settings.ordering_paused === 1 })
    }
    if (path === '/api/kitchen/status' && request.method === 'POST') {
      const body = await boundedJson(request, 1024)
      const previous: Record<string, string> = { preparing: 'new', ready: 'preparing', picked_up: 'ready' }
      if (typeof body.id !== 'string' || typeof body.status !== 'string' || !previous[body.status]) return json({ error: 'Invalid order status.' }, 400)
      const changed = await env.DB.batch([
        env.DB.prepare(`INSERT INTO order_status_events (id, order_id, previous_status, new_status, actor_type)
          SELECT ?, id, kitchen_status, ?, 'admin' FROM orders WHERE id = ? AND is_test = 1 AND payment_state = 'paid' AND kitchen_status = ?`).bind(crypto.randomUUID(), body.status, body.id, previous[body.status]),
        env.DB.prepare(`UPDATE orders SET kitchen_status = ?, updated_at = ? WHERE id = ? AND is_test = 1 AND payment_state = 'paid' AND kitchen_status = ?`).bind(body.status, new Date().toISOString(), body.id, previous[body.status]),
      ])
      if (changed[1].meta.changes !== 1) return json({ error: 'Order has changed. Refresh the dashboard.' }, 409)
      return json({ updated: true })
    }
    if (path === '/api/kitchen/pause' && request.method === 'POST') {
      const body = await boundedJson(request, 1024)
      if (typeof body.paused !== 'boolean') return json({ error: 'Invalid pause setting.' }, 400)
      const changed = await env.DB.prepare('UPDATE restaurant_settings SET ordering_paused = ?, updated_at = ? WHERE id = 1').bind(body.paused ? 1 : 0, new Date().toISOString()).run()
      if (changed.meta.changes !== 1) throw new Error('Settings missing')
      return json({ paused: body.paused })
    }
    return json({ error: 'Not found' }, 404)
  } catch {
    return json({ error: 'Kitchen storage is unavailable. New checkout will pause when the connection expires.' }, 503)
  }
}
