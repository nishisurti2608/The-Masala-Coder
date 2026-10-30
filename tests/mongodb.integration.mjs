import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import Stripe from 'stripe'
import { localSettings } from '../scripts/local-settings.mjs'
import { snapshot } from '../scripts/mongo-snapshot.mjs'
import { connectMongo, MongoStore, mongoCollections, mongoRuntimeCollections, customerKey } from '../worker/mongoStore.ts'
import { mongoRoutes } from '../worker/mongoApplication.ts'
import { processEmailOutbox } from '../worker/emailOutbox.ts'
import { passwordHash } from '../worker/password.ts'

const base = 'http://127.0.0.1:5174'
const contact = { name: 'Atlas Verification Guest', mobile: '4165550100', email: 'atlas-verification@example.test' }
const token = 'c'.repeat(64)
const request = (path, body, cookie) => new Request(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json', Origin: base }), ...(cookie ? { Cookie: cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })

test('Real Atlas sandbox: atomic payment, retries, authenticated kitchen/history, loyalty, rollback and session recovery', { timeout: 180000 }, async t => {
  const connection = await connectMongo(await localSettings())
  const prefix = `tmc_verify_${crypto.randomUUID().replaceAll('-','')}_`
  const store = new MongoStore(connection.store.db, prefix)
  t.after(async () => {
    try { for (const name of mongoRuntimeCollections) await store.collection(name).drop().catch(() => {}) }
    finally { await connection.client.close() }
  })
  await store.ensureIndexes()
  const sql = new DatabaseSync(':memory:')
  try {
    for (const name of ['0001_initial_schema.sql','0002_menu_snapshot.sql','0003_local_payment_test.sql','0004_kitchen_credentials.sql']) sql.exec(await readFile(`migrations/${name}`, 'utf8'))
    const seed = snapshot(sql)
    for (const name of mongoCollections) if (seed[name].length) await store.collection(name).insertMany(seed[name])
  } finally { sql.close() }
  await store.collection('admin_credentials').insertOne({ _id:1, id:1, username:'admin', password_hash:await passwordHash('test5'), credential_version:'verify-v1' })
  const env = { LOCAL_TEST_ENABLED:'true', STRIPE_TEST_SECRET_KEY:'sk_test_fixture', STRIPE_TEST_WEBHOOK_SECRET:'whsec_fixture' }
  const sessions = new Map(), parameters = new Map()
  const sdk = new Stripe('sk_test_fixture')
  const gateway = {
    async create(params,key) {
      if (parameters.has(key)) assert.deepEqual(params,parameters.get(key))
      else parameters.set(key,structuredClone(params))
      const id=`cs_test_${key}`
      if (!sessions.has(id)) sessions.set(id,{id,object:'checkout.session',livemode:false,mode:'payment',status:'open',payment_status:'unpaid',currency:'cad',amount_total:params.line_items.reduce((sum,line)=>sum+line.quantity*line.price_data.unit_amount,0),metadata:params.metadata,payment_intent:'pi_fixture',url:'https://checkout.stripe.com/c/pay/cs_test_fixture'})
      return sessions.get(id)
    },
    async retrieve(id) { return sessions.get(id) },
    async verify(raw,signature,secret) { return sdk.webhooks.constructEventAsync(raw,signature,secret,300,Stripe.createSubtleCryptoProvider()) },
  }
  const api = async req => { try { return await mongoRoutes(req,env,store,gateway) } catch { return Response.json({error:'Storage unavailable'},{status:503}) } }
  const checkoutBody = () => ({token,contact,pickupType:'asap',items:[{id:'paneer-royal',choice:'Spicy',instructions:'Pack separately',quantity:1}]})
  const webhook = (session,options={}) => {
    const payload=JSON.stringify({id:options.id??'evt_atlas_verification',type:'checkout.session.completed',livemode:options.live??false,data:{object:{id:session.id}}})
    const signature=sdk.webhooks.generateTestHeaderString({payload,secret:options.secret??env.STRIPE_TEST_WEBHOOK_SECRET,timestamp:options.timestamp})
    return api(new Request(base+'/api/stripe/webhook',{method:'POST',headers:{'Stripe-Signature':signature},body:payload}))
  }
  assert.equal((await api(request('/api/kitchen/orders'))).status,401)
  assert.equal((await api(request('/api/kitchen/history'))).status,401)
  assert.equal((await api(new Request(base+'/api/kitchen/login',{method:'POST'}))).status,403)
  for(let i=0;i<5;i++) assert.equal((await api(request('/api/kitchen/login',{username:'admin',password:'wrong5'}))).status,401)
  assert.equal((await api(request('/api/kitchen/login',{username:'admin',password:'test5'}))).status,429)
  await store.collection('kitchen_login_attempts').deleteMany({})
  const login=await api(request('/api/kitchen/login',{username:'admin',password:'test5'}))
  assert.equal(login.status,200); assert.match(login.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/)
  const cookie=login.headers.get('set-cookie').split(';')[0]
  assert.equal((await api(request('/api/test/checkout',checkoutBody()))).status,503,'No kitchen presence blocks checkout')
  assert.equal((await api(request('/api/kitchen/heartbeat',{},cookie))).status,200)
  const quote=await (await api(request('/api/cart/quote',{items:[{id:'paneer-royal',quantity:1,price:1}]}))).json()
  assert.equal(quote.totalCents,1016); assert.equal(quote.taxCents,117)
  assert.equal((await (await api(request('/api/test/readiness'))).json()).prepMinutes,30)
  assert.equal((await api(request('/api/kitchen/prep-time',{minutes:45,requestId:crypto.randomUUID()}))).status,401)
  for (const minutes of [null,'45',0,31,125]) assert.equal((await api(request('/api/kitchen/prep-time',{minutes,requestId:crypto.randomUUID()},cookie))).status,400)
  assert.equal((await api(new Request(base+'/api/kitchen/prep-time',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json',Origin:'https://other.example'},body:JSON.stringify({minutes:45,requestId:crypto.randomUUID()})}))).status,403)
  assert.equal((await api(request('/api/kitchen/prep-time',{minutes:45,requestId:crypto.randomUUID()},cookie))).status,200)
  assert.equal((await (await api(request('/api/test/readiness'))).json()).prepMinutes,45)
  assert.equal((await (await api(request('/api/test/readiness'))).json()).acceptingAsap,true,'Manual online status overrides the historical 00:30 cutoff')
  const first=await api(request('/api/test/checkout',checkoutBody())); assert.equal(first.status,200)
  assert.equal((await api(request('/api/test/checkout',checkoutBody()))).status,200)
  assert.equal([...parameters.values()][0].success_url,`${base}/#payment/${token}`,'Paid customer returns directly to their tracker')
  assert.equal(await store.collection('orders').countDocuments({}),1)
  assert.equal((await (await api(request('/api/kitchen/orders',undefined,cookie))).json()).orders.length,0)
  assert.equal((await (await api(request('/api/test/order-status',{token}))).json()).verified,false)
  const session=[...sessions.values()][0]; session.status='complete'; session.payment_status='paid'
  assert.equal((await webhook(session,{secret:'wrong'})).status,400)
  assert.equal((await webhook(session,{timestamp:Math.floor(Date.now()/1000)-600})).status,400)
  assert.equal((await webhook(session,{live:true})).status,400)
  for (const [key,value] of [['amount_total',1],['currency','usd'],['payment_status','unpaid'],['metadata',{order_id:'forged',attempt_id:session.metadata.attempt_id}]]) {
    const old=session[key];session[key]=value;assert.notEqual((await webhook(session)).status,200);session[key]=old
  }
  assert.equal((await api(request('/api/kitchen/pause',{paused:true},cookie))).status,200)
  assert.equal((await (await api(request('/api/test/readiness'))).json()).orderingPaused,true)
  const blockedCheckout=await api(request('/api/test/checkout',{...checkoutBody(),token:'b'.repeat(64)}))
  assert.equal(blockedCheckout.status,503,'Offline blocks new checkout')
  assert.match((await blockedCheckout.json()).error,/Kitchen is closed/)
  assert.equal(await store.collection('orders').countDocuments({}),1,'Offline request creates no new pending order')
  assert.equal(sessions.size,1,'Offline request creates no Stripe session')
  const original=store.transaction.bind(store)
  store.transaction=work=>original(async tx=>{await work(tx);throw new Error('Simulated failure after writes')})
  assert.equal((await webhook(session)).status,503)
  assert.equal(await store.collection('order_lines').countDocuments({}),0)
  assert.equal(await store.collection('stripe_events').countDocuments({}),0)
  assert.equal(await store.collection('email_outbox').countDocuments({}),0,'Email rolls back with payment')
  assert.equal((await store.collection('orders').findOne({})).payment_state,'pending')
  store.transaction=original
  const duplicate=await Promise.all([webhook(session),webhook(session)])
  assert.ok(duplicate.every(response=>response.status===200))
  assert.equal(await store.collection('order_lines').countDocuments({}),1)
  assert.equal((await store.collection('payment_attempt_lines').findOne({})).selected_options_json, '["Spicy","Special instructions: Pack separately"]')
  assert.equal((await store.collection('order_lines').findOne({})).selected_options_json, '["Spicy","Special instructions: Pack separately"]')
  assert.equal(await store.collection('stripe_events').countDocuments({}),1)
  assert.equal(await store.collection('email_outbox').countDocuments({}),1,'Duplicate payment queues one accepted email')
  assert.equal((await (await api(request('/api/test/order-status',{token}))).json()).verified,true)
  const paidOrder=await store.collection('orders').findOne({})
  const id=paidOrder.id
  assert.equal(Date.parse(paidOrder.requested_ready_at)-Date.parse(paidOrder.accepted_at),45*60000,'Payment uses saved prep time even when kitchen went offline')
  for(let i=0;i<5;i++) await store.collection('orders').insertOne({_id:`loyal-${i}`,id:`loyal-${i}`,order_number:`TEST-LOYAL-${i}`,customer_name:'Synthetic Loyal Guest',customer_email:i%2?' ATLAS-VERIFICATION@EXAMPLE.TEST ':contact.email,customer_key:customerKey(contact.email),customer_phone:contact.mobile,is_test:1,payment_state:'paid',kitchen_status:'picked_up',pickup_type:'asap',created_at:new Date().toISOString(),total_cents:1016})
  const queue=await (await api(request('/api/kitchen/orders',undefined,cookie))).json()
  assert.equal(queue.orders.length,1);assert.equal(queue.orders[0].is_loyal_customer,true);assert.equal(queue.orders[0].customer_paid_order_count,6)
  assert.ok(!JSON.stringify(queue).includes(contact.email))
  assert.equal((await api(request('/api/kitchen/status',{id,status:'ready'},cookie))).status,409)
  const timeChange={minutes:60,requestId:crypto.randomUUID()}
  store.transaction=work=>original(async tx=>{await work(tx);throw new Error('Timing save rollback')})
  assert.equal((await api(request('/api/kitchen/prep-time',timeChange,cookie))).status,503)
  assert.equal((await store.collection('orders').findOne({_id:id})).requested_ready_at,paidOrder.requested_ready_at)
  assert.equal((await store.collection('restaurant_settings').findOne({_id:1})).asap_prep_minutes,45)
  assert.equal(await store.collection('order_status_events').countDocuments({kind:'pickup_time'}),0)
  store.transaction=original
  const updates=await Promise.all([api(request('/api/kitchen/prep-time',timeChange,cookie)),api(request('/api/kitchen/prep-time',timeChange,cookie))])
  assert.ok(updates.every(response=>response.status===200))
  const updateResults=await Promise.all(updates.map(response=>response.json()))
  assert.deepEqual(updateResults[0],updateResults[1]);assert.equal(updateResults[0].updatedOrders,1)
  assert.equal(await store.collection('order_status_events').countDocuments({kind:'pickup_time'}),1,'A retry does not delay the same order again')
  assert.equal((await api(request('/api/kitchen/prep-time',{...timeChange,minutes:65},cookie))).status,409)
  const changedTracking=await (await api(request('/api/test/order-status',{token}))).json()
  assert.equal(Date.parse(changedTracking.requested_ready_at)-Date.parse(changedTracking.ready_time_updated_at),60*60000)
  assert.equal(changedTracking.verified,true)
  assert.equal((await store.collection('orders').findOne({_id:id})).total_cents,paidOrder.total_cents)
  const beforeIndividual=await store.collection('orders').findOne({_id:id})
  await store.collection('orders').insertOne({...beforeIndividual,_id:'other-active',id:'other-active',order_number:'TEST-OTHER-ACTIVE',customer_key:'other@example.test'})
  const individual={id,minutes:20,expectedReadyAt:beforeIndividual.requested_ready_at,requestId:crypto.randomUUID()}
  assert.equal((await api(request('/api/kitchen/order-pickup-time',individual))).status,401)
  assert.equal((await api(new Request(base+'/api/kitchen/order-pickup-time',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json',Origin:'https://other.example'},body:JSON.stringify(individual)}))).status,403)
  assert.equal((await api(request('/api/kitchen/order-pickup-time',{...individual,minutes:0},cookie))).status,400)
  store.transaction=work=>original(async tx=>{await work(tx);throw new Error('Individual timing rollback')})
  assert.equal((await api(request('/api/kitchen/order-pickup-time',individual,cookie))).status,503)
  assert.equal((await store.collection('orders').findOne({_id:id})).requested_ready_at,beforeIndividual.requested_ready_at)
  assert.equal(await store.collection('order_status_events').countDocuments({_id:`pickup-order:${individual.requestId}`}),0)
  store.transaction=original
  const individualResults=await Promise.all([api(request('/api/kitchen/order-pickup-time',individual,cookie)),api(request('/api/kitchen/order-pickup-time',individual,cookie))])
  assert.ok(individualResults.every(response=>response.status===200))
  const confirmations=await Promise.all(individualResults.map(response=>response.json()))
  assert.deepEqual(confirmations[0],confirmations[1])
  assert.equal(Date.parse(confirmations[0].readyAt)-Date.parse(confirmations[0].changedAt),20*60000)
  assert.equal((await store.collection('orders').findOne({_id:'other-active'})).requested_ready_at,beforeIndividual.requested_ready_at,'Other customer unchanged')
  assert.equal((await store.collection('restaurant_settings').findOne({_id:1})).asap_prep_minutes,60,'New-order default unchanged')
  assert.equal((await (await api(request('/api/test/order-status',{token}))).json()).requested_ready_at,confirmations[0].readyAt)
  assert.equal((await api(request('/api/kitchen/order-pickup-time',{...individual,minutes:25},cookie))).status,409)
  assert.equal((await api(request('/api/kitchen/order-pickup-time',{...individual,requestId:crypto.randomUUID()},cookie))).status,409,'Stale edit rejected')
  assert.equal((await api(request('/api/kitchen/order-pickup-time',{...individual,id:'loyal-0',requestId:crypto.randomUUID()},cookie))).status,409,'Picked up cannot be retimed')
  await store.collection('orders').deleteOne({_id:'other-active'})
  assert.equal((await api(request('/api/kitchen/status',{id,status:'preparing'},cookie))).status,200)
  const preparingOrder=await store.collection('orders').findOne({_id:id})
  assert.equal((await api(request('/api/kitchen/order-pickup-time',{id,minutes:35,expectedReadyAt:preparingOrder.requested_ready_at,requestId:crypto.randomUUID()},cookie))).status,200,'Preparing order can be retimed independently')
  for(const [fixtureId,change] of [['unpaid-edit',{payment_state:'pending'}],['refunded-edit',{payment_state:'refunded'}],['scheduled-edit',{pickup_type:'scheduled'}],['live-edit',{is_test:0}]]) {
    await store.collection('orders').insertOne({...preparingOrder,...change,_id:fixtureId,id:fixtureId,order_number:`TEST-${fixtureId.toUpperCase()}`})
    assert.equal((await api(request('/api/kitchen/order-pickup-time',{id:fixtureId,minutes:20,expectedReadyAt:preparingOrder.requested_ready_at,requestId:crypto.randomUUID()},cookie))).status,409)
    await store.collection('orders').deleteOne({_id:fixtureId})
  }
  assert.equal((await (await api(request('/api/kitchen/prep-time',{minutes:75,requestId:crypto.randomUUID()},cookie))).json()).updatedOrders,1)
  assert.equal((await api(request('/api/kitchen/status',{id,status:'ready'},cookie))).status,200)
  const readyAt=(await store.collection('orders').findOne({_id:id})).requested_ready_at
  assert.equal((await api(request('/api/kitchen/order-pickup-time',{id,minutes:20,expectedReadyAt:readyAt,requestId:crypto.randomUUID()},cookie))).status,409,'Ready orders cannot be retimed')
  assert.equal((await (await api(request('/api/kitchen/prep-time',{minutes:30,requestId:crypto.randomUUID()},cookie))).json()).updatedOrders,0)
  assert.equal((await store.collection('orders').findOne({_id:id})).requested_ready_at,readyAt)
  assert.equal((await api(request('/api/kitchen/status',{id,status:'picked_up'},cookie))).status,200)
  assert.equal((await (await api(request('/api/kitchen/prep-time',{minutes:45,requestId:crypto.randomUUID()},cookie))).json()).updatedOrders,0)
  assert.equal((await api(request('/api/kitchen/heartbeat',{},cookie))).status,200)
  assert.equal((await (await api(request('/api/test/readiness'))).json()).orderingPaused,true,'Heartbeat never silently brings an offline kitchen online')
  assert.equal((await api(request('/api/kitchen/pause',{paused:false},cookie))).status,200)
  assert.equal((await (await api(request('/api/test/readiness'))).json()).orderingPaused,false)

  await webhook(session,{id:'evt_late_duplicate'})
  assert.equal((await store.collection('orders').findOne({_id:id})).kitchen_status,'picked_up')
  assert.equal(await store.collection('email_outbox').countDocuments({}),3,'One accepted, preparing and ready email; no duplicate or pickup message')
  assert.equal((await api(request('/api/kitchen/email'))).status,401)
  const emails=await (await api(request('/api/kitchen/email',undefined,cookie))).json()
  assert.equal(emails.jobs.length,3)
  assert.equal((await api(request('/api/test/track-order',{orderNumber:queue.orders[0].order_number,email:'wrong@example.test'}))).status,404)
  const lookup=await (await api(request('/api/test/track-order',{orderNumber:queue.orders[0].order_number,email:contact.email}))).json()
  assert.match(lookup.token,/^[a-f0-9]{64}$/)
  const tracked=await (await api(request('/api/test/order-status',{token:lookup.token}))).json()
  assert.equal(tracked.kitchen_status,'picked_up');assert.equal(tracked.verified,true)
  assert.ok(!JSON.stringify(tracked).includes(contact.email))
  await store.collection('order_tracking_tokens').updateMany({},{$set:{expires_at:'2000-01-01T00:00:00Z'}})
  assert.equal((await api(request('/api/test/order-status',{token:lookup.token}))).status,404)
  for(let i=0;i<8;i++) await api(request('/api/test/track-order',{orderNumber:'TEST-NONEXISTENT',email:contact.email}))
  assert.equal((await api(request('/api/test/track-order',{orderNumber:'TEST-NONEXISTENT',email:contact.email}))).status,429)
  const emailEnv={EMAIL_MODE:'resend_test',RESEND_API_KEY:'re_fixture_only_1234',EMAIL_TEST_RECIPIENT:'owner@example.test'}
  const sends=[]
  const clock=new Date()
  await processEmailOutbox(store,{},()=>{throw new Error('Disabled email must not send')},clock)
  // Isolate the first job to exercise an uncertain submission and concurrent retries.
  await store.collection('email_outbox').updateMany({event:{$ne:'accepted'}},{$set:{next_attempt_at:'2099-01-01T00:00:00Z'}})
  const fakeSend=async (url,options)=>{sends.push({url,body:options.body,key:options.headers['Idempotency-Key']});if(sends.length===1) throw new Error('Uncertain network outcome');return Response.json({id:'provider-fixture'})}
  await processEmailOutbox(store,emailEnv,fakeSend,clock)
  assert.equal((await store.collection('email_outbox').findOne({event:'accepted'})).state,'pending')
  await Promise.all([processEmailOutbox(store,emailEnv,fakeSend,new Date(clock.getTime()+120000)),processEmailOutbox(store,emailEnv,fakeSend,new Date(clock.getTime()+120000))])
  assert.equal(sends.length,2);assert.deepEqual(sends[0],sends[1])
  assert.deepEqual(JSON.parse(sends[0].body).to,['owner@example.test'],'Never mail original customer in sandbox')
  assert.equal((await store.collection('email_outbox').findOne({event:'accepted'})).state,'submitted')
  await store.collection('email_outbox').updateOne({event:'ready'},{$set:{first_attempt_at:new Date(clock.getTime()-24*3600000).toISOString()}})
  await processEmailOutbox(store,emailEnv,()=>{throw new Error('Expired retry must not send')},clock)
  assert.equal((await store.collection('email_outbox').findOne({event:'ready'})).state,'review_required')
  const detail=await (await api(request(`/api/kitchen/history/${id}`,undefined,cookie))).json()
  assert.equal(detail.order.customer_email,contact.email);assert.equal(detail.lines.length,1)
  assert.deepEqual(detail.events.filter(event=>event.kind !== 'pickup_time').map(event=>event.new_status),['new','preparing','ready','picked_up'])
  assert.equal(detail.events.filter(event=>event.kind === 'pickup_time').length,4)
  assert.equal(detail.payments[0].stripe_payment_intent_id,'pi_fixture')
  assert.ok(!JSON.stringify(detail).includes('token_hash'));assert.ok(!JSON.stringify(detail).includes('password_hash'))
  const literal=await (await api(request('/api/kitchen/history?q='+encodeURIComponent('.*'),undefined,cookie))).json()
  assert.equal(literal.orders.length,0)
  await store.collection('orders').insertOne({_id:'not-test',id:'not-test',is_test:0,order_number:'HIDDEN',customer_key:customerKey(contact.email),payment_state:'paid'})
  assert.equal((await api(request('/api/kitchen/history/not-test',undefined,cookie))).status,404)
  for(let i=0;i<25;i++) await store.collection('orders').insertOne({_id:`pending-${i}`,id:`pending-${i}`,order_number:`TEST-PENDING-${i}`,customer_email:contact.email,customer_name:'Synthetic Pending',customer_phone:contact.mobile,customer_key:customerKey(contact.email),is_test:1,payment_state:i===0?'refunded':'pending',kitchen_status:null,created_at:new Date().toISOString(),total_cents:1016})
  assert.equal((await store.loyalty(contact.email)).customer_paid_order_count,6)
  const history1=await (await api(request('/api/kitchen/history',undefined,cookie))).json()
  const history2=await (await api(request('/api/kitchen/history?page=1',undefined,cookie))).json()
  assert.equal(history1.orders.length,25);assert.equal(history1.hasMore,true);assert.equal(history2.orders.length,6)
  await store.collection('admin_credentials').updateOne({_id:1},{$set:{credential_version:'verify-v2'}})
  assert.equal((await api(request('/api/kitchen/orders',undefined,cookie))).status,401)
  const login2=await api(request('/api/kitchen/login',{username:'admin',password:'test5'}));assert.equal(login2.status,200)
  const cookie2=login2.headers.get('set-cookie').split(';')[0]
  assert.equal((await api(request('/api/kitchen/logout',{},cookie2))).status,200)
  assert.equal((await api(request('/api/kitchen/history',undefined,cookie2))).status,401)
  assert.equal(await store.heartbeatConnected(),false)
})
