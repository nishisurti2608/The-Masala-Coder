import assert from 'node:assert/strict'
import test from 'node:test'
import { KitchenAlarm, unacceptedOrderCount } from '../src/kitchenAlarm.ts'

function fixture() {
  const tones = []
  let callback, cancelled = 0, scheduled = 0, closed = 0
  const context = {
    state: 'suspended', currentTime: 10, destination: {},
    async resume() { this.state = 'running' },
    async close() { this.state = 'closed'; closed++ },
    createOscillator() {
      const node = { frequency: {}, connect() {}, disconnect() { this.disconnected = true }, start(at) { this.started = at }, stop(at) { this.stopped = at ?? 'immediate' } }
      tones.push(node); return node
    },
    createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} } },
  }
  const alarm = new KitchenAlarm(() => context, (fn, delay) => {
    assert.equal(delay, 2000); callback = fn; scheduled++
    return () => { callback = undefined; cancelled++ }
  })
  return { alarm, context, tones, tick: () => callback?.(), counts: () => ({ cancelled, scheduled, closed }) }
}

test('FR-045: alarm needs enabling, repeats without duplicate loops, and acceptance stops scheduled tones immediately', async () => {
  const f = fixture()
  f.alarm.start(); assert.equal(f.tones.length, 0)
  await f.alarm.enable()
  f.alarm.start(); assert.equal(f.tones.length, 8)
  assert.deepEqual(f.tones.map(tone => tone.frequency.value), [800,1200,800,1200,800,1200,800,1200])
  f.alarm.start(); assert.equal(f.counts().scheduled, 1)
  f.tick(); assert.equal(f.tones.length, 16)
  f.alarm.stop()
  assert.equal(f.counts().cancelled, 1)
  assert.ok(f.tones.every(tone => tone.stopped === 'immediate' && tone.disconnected))
  f.tick(); assert.equal(f.tones.length, 16)
  f.alarm.start(); assert.equal(f.tones.length, 24, 'A subsequent paid-order alert can sound again')
  f.alarm.dispose()
  assert.equal(f.counts().closed, 1)
  f.tick(); assert.equal(f.tones.length, 24)
})

test('FR-045: test alarm plays one burst; blocked audio reports failure; disposal allows a fresh page session', async () => {
  const f = fixture()
  await f.alarm.enable(); f.alarm.preview()
  assert.equal(f.tones.length, 8)
  assert.equal(f.counts().scheduled, 0)
  f.tones[0].onended(); assert.equal(f.tones[0].disconnected, true)
  f.alarm.dispose()
  await f.alarm.enable(); f.alarm.preview()
  assert.equal(f.tones.length, 16)
  f.alarm.dispose()
  f.context.resume = async () => { f.context.state = 'suspended' }
  await assert.rejects(f.alarm.enable(), /Sound is blocked/)
  f.alarm.preview(); assert.equal(f.tones.length, 16)
  f.alarm.dispose()
})

// The dashboard uses confirmed server statuses, never a dismiss button or optimistic update.
test('FR-043/045: alarm remains required until every new order is confirmed accepted', () => {
  const orders = [{ kitchen_status: 'new' }, { kitchen_status: 'new' }, { kitchen_status: 'ready' }]
  assert.equal(unacceptedOrderCount(orders), 2)
  assert.equal(unacceptedOrderCount(orders), 2, 'A failed acceptance leaves the same server state and alarm')
  orders[0].kitchen_status = 'preparing'
  assert.equal(unacceptedOrderCount(orders), 1, 'Accepting one order must not silence another')
  orders[1].kitchen_status = 'preparing'
  assert.equal(unacceptedOrderCount(orders), 0)
  orders.push({ kitchen_status: 'new' })
  assert.equal(unacceptedOrderCount(orders), 1, 'Another new paid order needs acceptance')
  assert.equal(unacceptedOrderCount([]), 0)
})
