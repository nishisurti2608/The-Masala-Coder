import type { MongoStore } from './mongoStore.ts'
import { customerKey } from './mongoStore.ts'
import { boundedJson, hash, json, sameOrigin } from './testEnvironment.ts'

export async function lookupTracking(request: Request, store: MongoStore): Promise<Response> {
  if (!sameOrigin(request)) return json({error:'Use the TMC tracking page.'},403)
  const body = await boundedJson(request,2048)
  const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim().toUpperCase() : ''
  const email = typeof body.email === 'string' ? customerKey(body.email) : ''
  if (!/^TEST-[A-Z0-9-]{1,35}$/.test(orderNumber) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254) return json({error:'Enter your order number and checkout email.'},400)
  const now = new Date().toISOString(), cutoff = new Date(Date.now()-900000).toISOString(), admission = crypto.randomUUID()
  // Local sandbox is one laptop: a shared sliding limit avoids trusting spoofable IP headers.
  const limit = await store.collection('lookup_rate_limits').findOneAndUpdate({_id:'customer-tracking'},[
    {$set:{attempts:{$filter:{input:{$ifNull:['$attempts',[]]},as:'attempt',cond:{$gt:['$$attempt',cutoff]}}}}},
    {$set:{admitted_id:{$cond:[{$lt:[{$size:'$attempts'},10]},admission,null]},attempts:{$cond:[{$lt:[{$size:'$attempts'},10]},{$concatArrays:['$attempts',[now]]},'$attempts']}}},
  ],{upsert:true,returnDocument:'after'})
  if (limit?.admitted_id !== admission) return json({error:'Too many tracking lookups. Please wait 15 minutes or call TMC.'},429)
  const order = await store.collection('orders').findOne({order_number:orderNumber,customer_key:email,is_test:1,payment_state:'paid'})
  if (!order) return json({error:'Order not found. Check both the order number and checkout email.'},404)
  const token = crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','')
  const id = await hash(token)
  await store.collection('order_tracking_tokens').insertOne({_id:id,order_id:order.id,expires_at:new Date(Date.now()+8*3600000).toISOString(),created_at:now})
  return json({token})
}
