import { prepMinutes, validPrepMinutes, pickupReadyAt } from './pickupTiming.ts'
import { emailConfigured, presentEmail, queueCustomerEmail } from './emailOutbox.ts'
import type { TestEnv } from './testEnvironment.ts'
import type { MongoStore } from './mongoStore.ts'
import { fields } from './mongoStore.ts'
import { boundedJson, hash, json } from './testEnvironment.ts'
import { validUsername, verifyPassword } from './password.ts'

const sessionToken = (request: Request) => /(?:^|;\s*)tmc_kitchen=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('cookie') ?? '')?.[1]
export async function mongoKitchen(request: Request, store: MongoStore, env: TestEnv): Promise<Response> {
  const url = new URL(request.url), path = url.pathname, now = new Date().toISOString()
  if (path === '/api/kitchen/login' && request.method === 'POST') {
    const credential = await store.collection('admin_credentials').findOne({ _id: 1 })
    if (!credential?.credential_version) return json({ error: 'Kitchen account has not been migrated. Run npm run setup:kitchen.' }, 503)
    // Atomic sliding-window admission; rejected guesses cannot grow the stored array.
    const attemptId = crypto.randomUUID()
    const cutoff = new Date(Date.now() - 900000).toISOString()
    const admitted = await store.collection('kitchen_login_attempts').findOneAndUpdate({ _id: 'login' }, [
      { $set: { attempts: { $filter: { input: { $ifNull: ['$attempts', []] }, as: 'attempt', cond: { $gt: ['$$attempt', cutoff] } } } } },
      { $set: { admitted_id: { $cond: [{ $lt: [{ $size: '$attempts' }, 5] }, attemptId, null] }, attempts: { $cond: [{ $lt: [{ $size: '$attempts' }, 5] }, { $concatArrays: ['$attempts', [now]] }, '$attempts'] } } },
    ], { upsert: true, returnDocument: 'after' })
    if (!admitted || admitted.admitted_id !== attemptId) return json({ error: 'Too many sign-in attempts. Wait 15 minutes.' }, 429)
    const body = await boundedJson(request, 4096)
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
    const matches = await verifyPassword(typeof body.password === 'string' ? body.password : '', credential.password_hash)
    if (!validUsername(username) || username !== credential.username || !matches) return json({ error: 'Username or password not recognised.' }, 401)
    const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
    const expires_at = new Date(Date.now() + 8 * 3600000).toISOString()
    await store.transaction(async session => {
      const current = await store.collection('admin_credentials').findOne({ _id: 1, credential_version: credential.credential_version }, { session })
      if (!current) throw new Error('Credential changed')
      // Write the credential to serialize reset vs session creation.
      await store.collection('admin_credentials').updateOne({ _id: 1, credential_version: credential.credential_version }, { $set: { last_login_at: now } }, { session })
      await store.collection('kitchen_login_attempts').deleteMany({}, { session })
      await store.collection('admin_sessions').deleteMany({ expires_at: { $lte: now } }, { session })
      const id = crypto.randomUUID()
      await store.collection('admin_sessions').insertOne({ _id: id, id, token_hash: await hash(token), expires_at, created_at: now, credential_version: credential.credential_version }, { session })
    })
    return json({ signedIn: true }, 200, { 'Set-Cookie': `tmc_kitchen=${token}; HttpOnly; SameSite=Strict; Path=/api/kitchen; Max-Age=28800` })
  }
  const token = sessionToken(request)
  const saved = token ? await store.collection('admin_sessions').findOne({ token_hash: await hash(token), expires_at: { $gt: now } }) : null
  const credential = saved && await store.collection('admin_credentials').findOne({ _id: 1, credential_version: saved.credential_version })
  if (!saved || !credential?.credential_version) return json({ error: 'Sign in to the kitchen dashboard.' }, 401)
  if (path === '/api/kitchen/email' && request.method === 'GET') {
    const page = url.searchParams.get('page') ?? '0'
    if (!/^\d{1,6}$/.test(page)) return json({error:'Invalid email page.'},400)
    const jobs = await store.collection('email_outbox').find({}).sort({created_at:-1,_id:-1}).skip(Number(page)*20).limit(21).toArray()
    return json({mode:emailConfigured(env)?'resend_test':'preview',configured:emailConfigured(env),jobs:jobs.slice(0,20).map(presentEmail),hasMore:jobs.length>20})
  }
  if (path === '/api/kitchen/email/process' && request.method === 'POST') return emailConfigured(env) ? json({processing:true},202) : json({error:'Configure test email sending first. No message was sent.'},409)
  if (path === '/api/kitchen/logout' && request.method === 'POST') {
    await store.transaction(async session => {
      await store.collection('admin_sessions').deleteOne({ _id: saved._id }, { session })
      await store.collection('dashboard_heartbeats').deleteOne({ _id: 1 }, { session })
    })
    return json({ signedIn: false }, 200, { 'Set-Cookie': 'tmc_kitchen=; HttpOnly; SameSite=Strict; Path=/api/kitchen; Max-Age=0' })
  }
  if (path === '/api/kitchen/heartbeat' && request.method === 'POST') {
    await store.collection('dashboard_heartbeats').updateOne({ _id: 1 }, { $set: { id: 1, last_seen_at: now } }, { upsert: true })
    return json({ connected: true })
  }
  if (path === '/api/kitchen/orders' && request.method === 'GET') {
    const orders = await store.collection('orders').find({ is_test: 1, payment_state: 'paid', kitchen_status: { $in: ['new','preparing','ready'] }, $or: [{ pickup_type: 'asap' }, { pickup_type: 'scheduled', selected_window_start: { $lte: now } }] }).sort({ created_at: 1, _id: 1 }).toArray()
    const lines = orders.length ? await store.collection('order_lines').find({ order_id: { $in: orders.map(order => order.id) } }).sort({ created_at: 1, _id: 1 }).toArray() : []
    const settings = await store.collection('restaurant_settings').findOne({ _id: 1 })
    if (!settings) throw new Error('Settings missing')
    const presented = []
    for (const order of orders) presented.push({ ...fields(order, ['id','order_number','customer_name','total_cents','kitchen_status','requested_ready_at','accepted_at','created_at']), ...await store.loyalty(order.customer_email) })
    return json({ orders: presented, lines: lines.map(line => fields(line, ['order_id','item_name_snapshot','quantity','selected_options_json'])), orderingPaused: settings.ordering_paused !== 0, prepMinutes: prepMinutes(settings) })
  }
  if (path === '/api/kitchen/order-pickup-time' && request.method === 'POST') {
    const body=await boundedJson(request,2048)
    if (typeof body.id !== 'string' || !body.id || body.id.length>128 || !validPrepMinutes(body.minutes) || typeof body.requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(body.requestId) || typeof body.expectedReadyAt !== 'string' || body.expectedReadyAt.length>40 || !Number.isFinite(Date.parse(body.expectedReadyAt))) return json({error:'Choose a valid order and 15–120 minutes in 5-minute steps.'},400)
    const {id,minutes,requestId,expectedReadyAt}=body
    const result=await store.transaction(async session=>{
      const eventId=`pickup-order:${requestId}`
      const prior=await store.collection('order_status_events').findOne({_id:eventId},{session})
      if (prior) {
        if (prior.order_id !== id || prior.minutes !== minutes || prior.previous_ready_at !== expectedReadyAt) return null
        return {updated:true,readyAt:prior.new_ready_at,changedAt:prior.created_at}
      }
      const order=await store.collection('orders').findOne({_id:id,is_test:1,payment_state:'paid',pickup_type:'asap',kitchen_status:{$in:['new','preparing']},requested_ready_at:expectedReadyAt},{session})
      if (!order) return null
      const ready=pickupReadyAt(minutes,new Date(now))
      await store.collection('orders').updateOne({_id:id},{$set:{requested_ready_at:ready,ready_time_updated_at:now,updated_at:now}},{session})
      await store.collection('order_status_events').insertOne({_id:eventId,id:eventId,order_id:id,kind:'pickup_time',minutes,previous_status:order.kitchen_status,new_status:order.kitchen_status,previous_ready_at:order.requested_ready_at,new_ready_at:ready,actor_type:'admin',created_at:now},{session})
      return {updated:true,readyAt:ready,changedAt:now}
    })
    return result ? json(result) : json({error:'This order changed or is no longer waiting/preparing. Refresh before editing its pickup time.'},409)
  }
  if (path === '/api/kitchen/prep-time' && request.method === 'POST') {
    const body = await boundedJson(request,1024)
    if (!validPrepMinutes(body.minutes) || typeof body.requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(body.requestId)) return json({error:'Choose 15–120 minutes in 5-minute steps.'},400)
    const minutes=body.minutes, requestId=body.requestId
    const result=await store.transaction(async session=>{
      const receiptId=`pickup-settings:${requestId}`
      const receipt=await store.collection('order_status_events').findOne({_id:receiptId},{session})
      if (receipt) {
        if (receipt.minutes !== minutes) return null
        return {prepMinutes:minutes,updatedOrders:receipt.updated_orders,changedAt:receipt.created_at}
      }
      const settings=await store.collection('restaurant_settings').findOne({_id:1},{session})
      if (!settings) throw new Error('Settings missing')
      prepMinutes(settings)
      const ready=pickupReadyAt(minutes,new Date(now))
      // This settings write serializes this change with payment confirmation.
      await store.collection('restaurant_settings').updateOne({_id:1},{$set:{asap_prep_minutes:minutes,updated_at:now},$inc:{timing_sequence:1}},{session})
      const orders=await store.collection('orders').find({is_test:1,payment_state:'paid',pickup_type:'asap',kitchen_status:{$in:['new','preparing']}},{session}).toArray()
      for (const order of orders) {
        await store.collection('orders').updateOne({_id:order._id},{$set:{requested_ready_at:ready,ready_time_updated_at:now,updated_at:now}},{session})
        const id=`${requestId}:${order.id}:pickup`
        await store.collection('order_status_events').insertOne({_id:id,id,order_id:order.id,kind:'pickup_time',previous_status:order.kitchen_status,new_status:order.kitchen_status,previous_ready_at:order.requested_ready_at,new_ready_at:ready,actor_type:'admin',created_at:now},{session})
      }
      await store.collection('order_status_events').insertOne({_id:receiptId,id:receiptId,kind:'pickup_settings',order_id:null,minutes,updated_orders:orders.length,created_at:now,actor_type:'admin'},{session})
      return {prepMinutes:minutes,updatedOrders:orders.length,changedAt:now}
    })
    return result ? json(result) : json({error:'This time change was already used with another value. Refresh and try again.'},409)
  }
  if (path === '/api/kitchen/status' && request.method === 'POST') {
    const body = await boundedJson(request, 1024)
    const previous: Record<string, string> = { preparing: 'new', ready: 'preparing', picked_up: 'ready' }
    if (typeof body.id !== 'string' || typeof body.status !== 'string' || !previous[body.status]) return json({ error: 'Invalid order status.' }, 400)
    const id = body.id, status = body.status
    const changed = await store.transaction(async session => {
      const result = await store.collection('orders').updateOne({ _id: id, is_test: 1, payment_state: 'paid', kitchen_status: previous[status] }, { $set: { kitchen_status: status, updated_at: now } }, { session })
      if (!result.modifiedCount) return false
      const eventId = crypto.randomUUID()
      await store.collection('order_status_events').insertOne({ _id: eventId, id: eventId, order_id: id, previous_status: previous[status], new_status: status, actor_type: 'admin', created_at: now }, { session })
      if (status === 'preparing' || status === 'ready') {
        const order = await store.collection('orders').findOne({_id:id},{session})
        if (!order) throw new Error('Order missing')
        await queueCustomerEmail(store,order,status,session,now)
      }
      return true
    })
    return changed ? json({ updated: true }) : json({ error: 'Order has changed. Refresh the dashboard.' }, 409)
  }
  if (path === '/api/kitchen/pause' && request.method === 'POST') {
    const body = await boundedJson(request, 1024)
    if (typeof body.paused !== 'boolean') return json({ error: 'Invalid pause setting.' }, 400)
    const result = await store.collection('restaurant_settings').updateOne({ _id: 1 }, { $set: { ordering_paused: body.paused ? 1 : 0, updated_at: now } })
    if (result.matchedCount !== 1) throw new Error('Settings missing')
    return json({ paused: body.paused })
  }
  if (path === '/api/kitchen/history' && request.method === 'GET') {
    const search = (url.searchParams.get('q') ?? '').trim(), pageText = url.searchParams.get('page') ?? '0'
    if (search.length > 100 || !/^\d{1,6}$/.test(pageText)) return json({ error: 'Invalid history search or page.' }, 400)
    // Escape every regular-expression character so customer input is literal text.
    const literal = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const filter = { is_test: 1, ...(search ? { $or: ['order_number','customer_name','customer_phone','customer_email'].map(key => ({ [key]: { $regex: literal, $options: 'i' } })) } : {}) }
    const rows = await store.collection('orders').find(filter).sort({ created_at: -1, _id: -1 }).skip(Number(pageText) * 25).limit(26).toArray()
    const orders = []
    for (const order of rows.slice(0, 25)) orders.push({ ...fields(order, ['id','order_number','customer_name','created_at','requested_ready_at','payment_state','kitchen_status','total_cents']), ...await store.loyalty(order.customer_email) })
    return json({ orders, hasMore: rows.length > 25, page: Number(pageText) })
  }
  if (path.startsWith('/api/kitchen/history/') && request.method === 'GET') {
    const id = decodeURIComponent(path.slice('/api/kitchen/history/'.length))
    if (!id || id.length > 128) return json({ error: 'Invalid order reference.' }, 400)
    const order = await store.collection('orders').findOne({ _id: id, is_test: 1 })
    if (!order) return json({ error: 'Test order not found.' }, 404)
    const lines = await store.collection('order_lines').find({ order_id: id }).sort({ created_at: 1, _id: 1 }).toArray()
    const payments = await store.collection('payment_attempts').find({ order_id: id }).sort({ created_at: 1, _id: 1 }).toArray()
    const attemptLines = payments.length ? await store.collection('payment_attempt_lines').find({ payment_attempt_id: { $in: payments.map(payment => payment.id) } }).toArray() : []
    const events = await store.collection('order_status_events').find({ order_id: id }).sort({ created_at: 1, _id: 1 }).toArray()
    const orderFields = ['id','order_number','customer_name','customer_phone','customer_email','pickup_type','selected_window_start','selected_window_end','payment_state','kitchen_status','subtotal_cents','tax_cents','total_cents','requested_ready_at','created_at','updated_at']
    const lineFields = ['id','item_name_snapshot','selected_options_json','quantity','unit_price_cents','line_total_cents','created_at','payment_attempt_id']
    return json({ order: { ...fields(order, orderFields), payment_verified_at: order.accepted_at ?? null, ...await store.loyalty(order.customer_email) }, lines: lines.map(line => fields(line, lineFields)), payments: payments.map(payment => fields(payment, ['id','purpose','state','amount_cents','stripe_checkout_session_id','stripe_payment_intent_id','created_at','updated_at'])), attemptLines: attemptLines.map(line => fields(line, lineFields)), events: events.map(event => fields(event, ['id','kind','previous_status','new_status','previous_ready_at','new_ready_at','actor_type','created_at'])) })
  }
  return json({ error: 'Not found' }, 404)
}
