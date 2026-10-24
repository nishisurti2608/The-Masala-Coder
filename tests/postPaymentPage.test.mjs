import assert from 'node:assert/strict'
import {after,test} from 'node:test'
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import ts from 'typescript'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

const parent=resolve('node_modules/.tmp')
await mkdir(parent,{recursive:true})
const directory=await mkdtemp(join(parent,'tmc-tracker-test-'))
after(()=>rm(directory,{recursive:true,force:true}))
for(const [name,ext] of [['OrderPickupTime','tsx'],['PostPaymentPage','tsx'],['OrderTracker','tsx'],['orderTracking','ts']]){
  const source=await readFile(`src/${name}.${ext}`,'utf8')
  const result=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2023}}).outputText.replace(/(['"])\.\/orderTracking\1/g,"'./orderTracking.mjs'").replace(/import ['"]\.\/[^'"]+\.css['"];?\n/g,'')
  await writeFile(join(directory,`${name}.mjs`),result)
}
const {PostPaymentPage}=await import(pathToFileURL(join(directory,'PostPaymentPage.mjs')))
const {OrderTracker}=await import(pathToFileURL(join(directory,'OrderTracker.mjs')))
const render=(status,error='')=>renderToStaticMarkup(createElement(PostPaymentPage,null,createElement(OrderTracker,{status,error,lastUpdated:'2026-10-22T16:00:00Z'})))
const paid={verified:true,order_number:'TEST-SYNTHETIC',payment_state:'paid',kitchen_status:'new',requested_ready_at:'2026-10-22T16:30:00Z'}

test('FR-021/043: paid return is a dedicated tracker without lookup or menu-preview distractions',()=>{
  const html=render(paid)
  for(const text of ['Your pickup order','TEST-SYNTHETIC','Order accepted','Preparing order','Ready for pickup','ESTIMATED PICKUP','updates every 5 seconds']) assert.ok(html.includes(text),text)
  assert.equal((html.match(/aria-current="step"/g)||[]).length,1)
  for(const text of ['<form','<input','MENU PREVIEW','Open preview cart','Main navigation']) assert.ok(!html.includes(text),text)
})
test('FR-021/022/044: return cannot claim payment before verification; kitchen states and connection loss remain authoritative',()=>{
  const waiting=render({...paid,verified:false,payment_state:'pending',kitchen_status:null})
  assert.ok(waiting.includes('Checking your payment'));assert.ok(!waiting.includes('aria-current="step"'));assert.ok(!waiting.includes('TEST-SYNTHETIC'))
  assert.ok(render({...paid,kitchen_status:'preparing'}).includes('Good food is on the way.'))
  assert.ok(render({...paid,kitchen_status:'ready'}).includes('Your order is ready!'))
  assert.ok(render({...paid,kitchen_status:'picked_up'}).includes('Thanks for picking up!'))
  assert.ok(render({...paid,ready_time_updated_at:'2026-10-22T16:00:00Z'}).includes('The kitchen updated your pickup estimate'))
  assert.ok(render(paid,'Status unavailable').includes('Showing the last confirmed update'))
})

const {OrderPickupTime}=await import(pathToFileURL(join(directory,'OrderPickupTime.mjs')))
test('Owner per-order timing: card explicitly scopes its editor to one customer',()=>{
  const html=renderToStaticMarkup(createElement(OrderPickupTime,{id:'synthetic',readyAt:'2026-10-22T16:30:00Z',disabled:false,onSave:async()=>true}))
  assert.ok(html.includes('This order: ready in (minutes)'))
  assert.ok(html.includes('Update this order'))
  assert.ok(html.includes('updates only this customer'))
  assert.ok(html.includes('min="15"'));assert.ok(html.includes('max="120"'))
})
