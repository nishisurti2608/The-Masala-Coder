import type { ClientSession } from 'mongodb'
import type { MongoStore, Row } from './mongoStore.ts'
import { fields } from './mongoStore.ts'
import type { TestEnv } from './testEnvironment.ts'
import { hash } from './testEnvironment.ts'

export type EmailEvent = 'accepted' | 'preparing' | 'ready'
export function emailPreview(job: Record<string, unknown>) {
  const event = String(job.event)
  const title = event === 'ready' ? 'Ready for pickup' : event === 'preparing' ? 'Preparing your order' : 'Order accepted'
  const ready = typeof job.ready_at === 'string' && Number.isFinite(Date.parse(job.ready_at)) ? new Intl.DateTimeFormat('en-CA', { timeZone:'America/Toronto', hour:'numeric', minute:'2-digit' }).format(new Date(job.ready_at)) : 'Check your tracker'
  return {
    subject: `[TMC TEST] ${job.order_number} — ${title}`,
    text: `TMC — ${title}\n\nHi ${job.customer_name},\n\nOrder number: ${job.order_number}\n${event === 'ready' ? 'Your order is ready for pickup.' : event === 'preparing' ? 'The kitchen is preparing your order.' : 'Your test payment was verified and your order is with the kitchen.'}\nPaid total: CAD $${(Number(job.amount_cents) / 100).toFixed(2)}\n${event === 'ready' ? '' : `Estimated pickup: ${ready} (America/Toronto)\n`}\nPickup: 1725 Matheson Blvd Unit #3, Mississauga, ON L4W 1Z1\nPhone: (647) 876-8813\n\nTrack your test order: http://127.0.0.1:5174/#track\nEnter your order number and checkout email. This local test link opens only on the computer running TMC.\n\nSANDBOX TEST: no real payment was taken. Test email is routed to the configured test recipient.`,
  }
}
export function makeEmailJob(order: Record<string, unknown>, event: EmailEvent, now: string): Row {
  if (order.is_test !== 1 || order.payment_state !== 'paid' || typeof order.customer_email !== 'string' || typeof order.id !== 'string') throw new Error('Email requires a saved paid test order')
  return { _id:`${order.id}:${event}:v1`, order_id:order.id, order_number:order.order_number, customer_name:order.customer_name, recipient:order.customer_email, amount_cents:order.total_cents, ready_at:order.requested_ready_at ?? null, event, state:'pending', attempts:0, created_at:now, next_attempt_at:now, first_attempt_at:null, submitted_at:null, last_error:null }
}
export async function queueCustomerEmail(store: MongoStore, order: Record<string,unknown>, event: EmailEvent, session: ClientSession, now: string) {
  const job = makeEmailJob(order,event,now)
  await store.collection('email_outbox').updateOne({ _id:job._id }, { $setOnInsert:job }, { upsert:true,session })
}
export const emailConfigured = (env: TestEnv) => env.EMAIL_MODE === 'resend_test' && /^re_[A-Za-z0-9_-]{12,}$/.test(env.RESEND_API_KEY ?? '') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.EMAIL_TEST_RECIPIENT ?? '')

// One leased message per invocation. Provider keys expire after 24h; never auto-resend
// an uncertain submission outside that window, and never change a retried payload.
export async function processEmailOutbox(store: MongoStore, env: TestEnv, send: typeof fetch = fetch, clock = new Date()): Promise<void> {
  if (!emailConfigured(env)) return
  const now = clock.toISOString()
  const cutoff = new Date(clock.getTime() - 23 * 3600000).toISOString()
  await store.collection('email_outbox').updateMany({ state:{ $in:['pending','sending'] }, first_attempt_at:{ $type:'string',$lte:cutoff } }, { $set:{ state:'review_required',last_error:'Submission is uncertain and the safe retry window expired. Check the email provider before any resend.' } })
  const lease = crypto.randomUUID()
  const job = await store.collection('email_outbox').findOneAndUpdate({ $or:[{state:'pending',next_attempt_at:{$lte:now}},{state:'sending',lease_expires_at:{$lte:now}}] }, [
    { $set:{ state:'sending', lease_token:lease, lease_expires_at:new Date(clock.getTime()+120000).toISOString(), attempts:{$add:[{$ifNull:['$attempts',0]},1]}, first_attempt_at:{$ifNull:['$first_attempt_at',now]} } },
  ], { sort:{created_at:1,_id:1},returnDocument:'after' })
  if (!job) return
  const filter = { _id:job._id,lease_token:lease }
  const preview = emailPreview(job)
  const body = job.send_body ?? { from:'TMC <onboarding@resend.dev>',to:[env.EMAIL_TEST_RECIPIENT],subject:preview.subject,text:preview.text }
  if (body.from !== 'TMC <onboarding@resend.dev>' || body.to?.length !== 1 || body.to[0] !== env.EMAIL_TEST_RECIPIENT) {
    await store.collection('email_outbox').updateOne(filter,{$set:{state:'review_required',last_error:'Test recipient changed. Review the previous submission before retrying.'}});return
  }
  await store.collection('email_outbox').updateOne(filter,{$set:{send_body:body}})
  let response: Response
  try {
    response = await send('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json','User-Agent':'TMC-Sandbox/0.0.0','Idempotency-Key':`tmc-${await hash(String(job._id))}`},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)})
    if (response.ok) {
      const data = await response.json() as { id?: string }
      if (!data.id || !/^[A-Za-z0-9_-]{1,200}$/.test(data.id)) throw new Error('Uncertain provider response')
      await store.collection('email_outbox').updateOne(filter,{$set:{state:'submitted',provider_id:data.id,submitted_at:new Date().toISOString(),last_error:null}})
      return
    }
  } catch {
    await store.collection('email_outbox').updateOne(filter,{$set:{state:'pending',next_attempt_at:new Date(clock.getTime()+Math.min(1800,30*2**Math.min(job.attempts,6))*1000).toISOString(),last_error:'Email submission could not be confirmed. A safe retry is queued.'}})
    return
  }
  const permanent = response.status >= 400 && response.status < 500 && response.status !== 429
  await store.collection('email_outbox').updateOne(filter,{$set:{state:permanent?'failed':'pending',next_attempt_at:new Date(clock.getTime()+300000).toISOString(),last_error:permanent?'Email provider rejected the request. Check sender, test recipient and API key.':'Email provider is temporarily unavailable or rate limited. Retry is queued.'}})
}
export function presentEmail(job: Row) { return {...fields(job,['_id','order_number','event','recipient','state','created_at','submitted_at','attempts','last_error']),id:job._id,preview:emailPreview(job)} }
