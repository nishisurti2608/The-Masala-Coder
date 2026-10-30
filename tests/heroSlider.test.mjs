import assert from 'node:assert/strict'
import test from 'node:test'
import { startHeroRotation } from '../src/heroSlider.ts'

test('FR-010: slideshow advances every five seconds, respects pause guards and stops after disposal', t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  let slides = 0
  let permitted = true
  const stop = startHeroRotation(() => { slides++ }, () => permitted)
  t.mock.timers.tick(4999)
  assert.equal(slides, 0)
  t.mock.timers.tick(1)
  assert.equal(slides, 1)
  permitted = false
  t.mock.timers.tick(15000)
  assert.equal(slides, 1)
  permitted = true
  t.mock.timers.tick(5000)
  assert.equal(slides, 2)
  stop()
  t.mock.timers.tick(15000)
  assert.equal(slides, 2)
})
