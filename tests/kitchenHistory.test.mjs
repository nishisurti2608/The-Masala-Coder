import assert from 'node:assert/strict'
import test from 'node:test'
import { kitchenTime } from '../src/kitchenHistory.ts'

test('Kitchen history renders SQLite and ISO UTC timestamps consistently in Toronto, including DST', () => {
  assert.equal(kitchenTime('2026-10-22 16:15:30'), kitchenTime('2026-10-22T16:15:30Z'))
  assert.match(kitchenTime('2026-10-22T16:15:30Z'), /12:15:30/)
  assert.match(kitchenTime('2026-12-22T16:15:30Z'), /11:15:30/)
  assert.equal(kitchenTime(null), 'Not recorded')
  assert.equal(kitchenTime('not a date'), 'Not recorded')
})
