import assert from 'node:assert/strict'
import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { readFile } from 'node:fs/promises'
import { snapshot, fingerprint } from '../scripts/mongo-snapshot.mjs'
import worker from '../worker/index.ts'

test('Atlas migration preserves menu/IDs, normalizes times and email keys, excludes sessions and leaves the source intact', async t => {
  const sql = new DatabaseSync(':memory:'); t.after(()=>sql.close())
  for (const name of ['0001_initial_schema.sql','0002_menu_snapshot.sql','0003_local_payment_test.sql','0004_kitchen_credentials.sql']) sql.exec(await readFile(`migrations/${name}`,'utf8'))
  sql.prepare("INSERT INTO orders (id,order_number,customer_name,customer_phone,customer_email,pickup_type,is_test,created_at) VALUES ('fixture','TEST-MIGRATION','Synthetic Guest','4165550100',' GUEST@EXAMPLE.TEST ','asap',1,'2026-10-22 16:00:00')").run()
  sql.prepare("INSERT INTO admin_sessions (id,token_hash,expires_at) VALUES ('old','fixture-token','2099-01-01T00:00:00Z')").run()
  const data = snapshot(sql)
  assert.equal(data.menu_items.length,43)
  assert.equal(data.orders[0]._id,'fixture');assert.equal(data.orders[0].customer_key,'guest@example.test')
  assert.equal(data.orders[0].created_at,'2026-10-22T16:00:00Z')
  assert.deepEqual(data.admin_sessions,[])
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM admin_sessions').get().count,1)
  assert.equal(fingerprint(snapshot(sql)),fingerprint(data))
  sql.prepare("UPDATE orders SET total_cents=1 WHERE id='fixture'").run()
  assert.throws(()=>snapshot(sql),/amounts/)
})

test('Selected or default MongoDB storage fails closed without credentials and never reads the local fallback', async () => {
  let reads=0
  const DB={prepare(){reads++;throw new Error('Fallback must not run')}}
  for (const STORAGE_PROVIDER of ['mongodb',undefined,'unknown']) {
    const response=await worker.fetch(new Request('http://127.0.0.1:5174/api/cart/quote',{method:'POST'}),{DB,LOCAL_TEST_ENABLED:'true',STORAGE_PROVIDER})
    assert.equal(response.status,503)
  }
  assert.equal(reads,0)
  const frozen=await worker.fetch(new Request('http://127.0.0.1:5174/api/health'),{DB,STORAGE_MIGRATION:'freeze'})
  assert.equal(frozen.status,503);assert.equal(reads,0)
})
