import assert from 'node:assert/strict'
import test from 'node:test'
import {prepMinutes,validPrepMinutes,pickupReadyAt} from '../worker/pickupTiming.ts'

test('Owner manual pickup timing: default 30, bounded minutes and corrupt settings fail closed',()=>{
  assert.equal(prepMinutes({}),30)
  for(const value of [15,30,45,60,90,120]){assert.equal(validPrepMinutes(value),true);assert.equal(prepMinutes({asap_prep_minutes:value}),value)}
  for(const value of [null,'45',0,-1,14,121,30.5,31,Infinity,NaN]){
    assert.equal(validPrepMinutes(value),false)
    assert.throws(()=>prepMinutes({asap_prep_minutes:value}))
    assert.throws(()=>pickupReadyAt(value,new Date()))
  }
})
test('Pickup estimate uses elapsed minutes across Toronto midnight and DST boundaries',()=>{
  assert.equal(pickupReadyAt(60,new Date('2026-11-01T05:30:00Z')),'2026-11-01T06:30:00.000Z')
  assert.equal(pickupReadyAt(45,new Date('2026-10-23T04:20:00Z')),'2026-10-23T05:05:00.000Z')
})
