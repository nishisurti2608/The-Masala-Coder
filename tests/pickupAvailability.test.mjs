import assert from 'node:assert/strict'
import test from 'node:test'
import {canStartPickup,kitchenClosed,isPickupReadiness,pickupAvailabilityText} from '../src/pickupOrderingState.ts'
const open={testMode:true,orderingPaused:false,kitchenConnected:true,acceptingAsap:true,stripeConfigured:true,prepMinutes:30}
test('FR-014/NFR-006: offline, disconnected and closed-hours states block ordering and say kitchen is closed',()=>{
  for(const change of [{orderingPaused:true},{kitchenConnected:false},{acceptingAsap:false}]){
    const state={...open,...change}
    assert.equal(isPickupReadiness(state),true)
    assert.equal(canStartPickup(state),false)
    assert.equal(kitchenClosed(state),true)
    assert.equal(pickupAvailabilityText(state),'Kitchen is closed')
  }
  assert.equal(canStartPickup(open),true)
  assert.equal(pickupAvailabilityText({...open,prepMinutes:45}),'ASAP · about 45 mins')
})
test('NFR-007: unavailable, malformed or unconfigured readiness cannot enable ordering',()=>{
  assert.equal(canStartPickup(null),false)
  assert.equal(kitchenClosed(null),false)
  assert.equal(canStartPickup({...open,stripeConfigured:false}),false)
  for(const state of [null,{}, {...open,testMode:false},{...open,orderingPaused:'false'},{...open,kitchenConnected:1},{...open,prepMinutes:'30'},{...open,prepMinutes:0}])assert.equal(isPickupReadiness(state),false)
})
