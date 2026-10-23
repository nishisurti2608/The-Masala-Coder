import assert from 'node:assert/strict'
import test from 'node:test'
import {emailSetupFailure, verifyEmailSetup} from '../scripts/email-setup.mjs'

const key='re_synthetic_secret_never_print',recipient='synthetic@example.test'
test('FR-003/NFR-003: email setup diagnoses failures without exposing credentials or saving unverified settings',async()=>{
  const cases=[
    [Object.assign(new Error(key),{cause:{code:'ENOTFOUND'}}),/DNS lookup failed/],
    [Object.assign(new Error(key),{name:'TimeoutError'}),/timed out/],
    [Object.assign(new Error(key),{cause:{code:'SELF_SIGNED_CERT_IN_CHAIN'}}),/do not disable certificate checks/],
    [new Error(key),/Could not connect/],
  ]
  for(const [error,expected] of cases){
    const result=await verifyEmailSetup(key,recipient,{send:async()=>{throw error},save:()=>assert.fail('Must not save')})
    assert.equal(result.ok,false);assert.match(result.message,expected);assert.ok(!result.message.includes(key))
  }
  for(const [status,expected] of [[401,/API key/],[403,/registered/],[429,/limiting/],[500,/did not accept/]]){
    const result=await verifyEmailSetup(key,recipient,{send:async()=>new Response(key,{status}),save:()=>assert.fail('Must not save')})
    assert.equal(result.ok,false);assert.match(result.message,expected);assert.ok(!result.message.includes(key))
  }
})
test('FR-003: save only after verified provider acceptance; distinguish uncertain response from local save failure',async()=>{
  let saved,requests=0
  const result=await verifyEmailSetup(key,recipient,{id:'fixture',send:async(url,options)=>{requests++;assert.equal(url,'https://api.resend.com/emails');assert.equal(options.headers['Idempotency-Key'],'tmc-setup-fixture');assert.equal(options.headers['User-Agent'],'TMC-Sandbox/0.0.0');assert.deepEqual(JSON.parse(options.body).to,[recipient]);return Response.json({id:'accepted-fixture'})},save:async values=>{saved=values}})
  assert.equal(result.ok,true);assert.equal(requests,1);assert.deepEqual(saved,{EMAIL_MODE:'resend_test',RESEND_API_KEY:key,EMAIL_TEST_RECIPIENT:recipient})
  for(const response of [Response.json({}),new Response('broken')]){
    const failure=await verifyEmailSetup(key,recipient,{send:async()=>response,save:()=>assert.fail('Must not save')})
    assert.equal(failure.ok,false);assert.match(failure.message,/may have been submitted/)
  }
  const failure=await verifyEmailSetup(key,recipient,{send:async()=>Response.json({id:'fixture'}),save:()=>{throw new Error(key)}})
  assert.equal(failure.ok,false);assert.match(failure.message,/accepted.*could not be saved/);assert.ok(!failure.message.includes(key))
  assert.match(emailSetupFailure(new Error('Run this setup command in your own interactive terminal.'),'prompt'),/interactive terminal/)
})

test('NFR-003: setup transport retains TLS verification, passes deadline and never follows redirects',async()=>{
  const {EventEmitter}=await import('node:events')
  const {resendTransport}=await import('../scripts/resend-transport.mjs')
  const signal=AbortSignal.timeout(45000)
  let calls=0
  const send=(url,options,onResponse)=>{
    calls++;assert.equal(url,'https://api.resend.com/emails');assert.equal(options.rejectUnauthorized,true);assert.equal(options.signal,signal)
    const outgoing=new EventEmitter()
    outgoing.end=()=>queueMicrotask(()=>{
      const incoming=new EventEmitter();incoming.statusCode=302;onResponse(incoming)
      incoming.emit('data',Buffer.from('{}'));incoming.emit('end')
    })
    return outgoing
  }
  const response=await resendTransport('https://api.resend.com/emails',{signal},send)
  assert.equal(response.status,302);assert.equal(calls,1)
  await assert.rejects(resendTransport('http://api.resend.com/emails',{},()=>assert.fail('Reject insecure URL')))
  await assert.rejects(resendTransport('https://other.example/emails',{},()=>assert.fail('Reject unexpected destination')))
})
