import assert from 'node:assert/strict'
import test from 'node:test'
import { trackingStage } from '../src/orderTracking.ts'
import { makeEmailJob, emailPreview, emailConfigured } from '../worker/emailOutbox.ts'

test('FR-021/043: tracker only advances on verified paid server status', () => {
  for (const value of [null, {verified:false,payment_state:'paid',kitchen_status:'ready'}, {verified:true,payment_state:'pending',kitchen_status:'ready'}, {verified:true,payment_state:'refunded',kitchen_status:'ready'}, {verified:true,payment_state:'paid',kitchen_status:'forged'}]) assert.equal(trackingStage(value),-1)
  for (const [index,kitchen_status] of ['new','preparing','ready','picked_up'].entries()) assert.equal(trackingStage({verified:true,payment_state:'paid',kitchen_status}),index)
})
test('FR-003/021: email snapshots require paid sandbox orders and use stable event identities', () => {
  const order = { id:'synthetic',order_number:'TEST-SYNTHETIC',customer_name:'Synthetic Guest',customer_email:'guest@example.test',total_cents:1016,requested_ready_at:'2026-10-22T16:30:00Z',is_test:1,payment_state:'paid' }
  for(const change of [{payment_state:'pending'},{payment_state:'refunded'},{is_test:0}]) assert.throws(()=>makeEmailJob({...order,...change},'accepted','2026-10-22T16:00:00Z'))
  const accepted=makeEmailJob(order,'accepted','2026-10-22T16:00:00Z')
  assert.equal(accepted._id,makeEmailJob(order,'accepted','2026-10-22T16:05:00Z')._id)
  assert.notEqual(accepted._id,makeEmailJob(order,'ready','2026-10-22T16:05:00Z')._id)
  const preview=emailPreview(accepted)
  assert.match(preview.subject,/TEST-SYNTHETIC.*Order accepted/)
  assert.match(preview.text,/CAD \$10.16/)
  assert.match(preview.text,/127.0.0.1:5174\/#track/)
  assert.match(emailPreview({...accepted,event:'ready'}).text,/Your order is ready for pickup/)
  assert.equal(emailConfigured({}),false)
  assert.equal(emailConfigured({EMAIL_MODE:'resend_test',RESEND_API_KEY:'re_fixture_only_1234',EMAIL_TEST_RECIPIENT:'owner@example.test'}),true)
})
