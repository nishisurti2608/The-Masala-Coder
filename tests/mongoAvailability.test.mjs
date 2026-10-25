import assert from 'node:assert/strict'
import test from 'node:test'
import {mongoPayments} from '../worker/mongoPayments.ts'
const env={LOCAL_TEST_ENABLED:'true',STRIPE_TEST_SECRET_KEY:'sk_test_fixture',STRIPE_TEST_WEBHOOK_SECRET:'whsec_fixture'}
const request=()=>new Request('http://127.0.0.1:5174/api/test/readiness')

test('Owner manual-only policy: MongoDB readiness ignores the historical cutoff but preserves offline and connection gates',async t=>{
  t.mock.timers.enable({apis:['Date']})
  const settings={ordering_paused:0,order_cutoff_local_time:'00:30'}
  let connected=true
  const store={collection:()=>({findOne:async()=>settings}),heartbeatConnected:async()=>connected}
  for(const time of ['2026-10-22T04:30:01Z','2026-10-22T05:01:00Z','2026-10-25T14:00:00Z','2026-11-01T06:30:00Z']){
    t.mock.timers.setTime(Date.parse(time))
    const response=await mongoPayments(request(),env,store)
    assert.equal(response.status,200)
    const result=await response.json()
    assert.equal(result.acceptingAsap,true)
    assert.equal(result.orderingPaused,false)
  }
  connected=false
  assert.equal((await (await mongoPayments(request(),env,store)).json()).kitchenConnected,false)
  settings.ordering_paused=1
  assert.equal((await (await mongoPayments(request(),env,store)).json()).orderingPaused,true)
  store.collection=()=>({findOne:async()=>{throw new Error('Synthetic storage failure')}})
  assert.equal((await mongoPayments(request(),env,store)).status,503)
})
