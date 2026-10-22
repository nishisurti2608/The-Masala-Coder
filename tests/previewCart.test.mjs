import assert from 'node:assert/strict'
import test from 'node:test'
import { changePreviewQuantity, previewLineCents, previewSubtotalCents } from '../src/previewCart.ts'

test('FR-010: repeated quantities and mixed prices total exactly in cents', () => {
  const items = [{ id: 'snack', price: 2.99 }, { id: 'extra', price: 1.99 }]
  assert.equal(previewLineCents(2.99, 3), 897)
  assert.equal(previewSubtotalCents(items, { snack: 3, extra: 2 }), 1295)
  assert.equal(previewSubtotalCents(items, {}), 0)
})

test('FR-010: changing one selection preserves other quantities and the previous cart', () => {
  const cart = { snack: 1, extra: 2 }
  assert.deepEqual(changePreviewQuantity(cart, 'snack', 1), { snack: 2, extra: 2 })
  assert.deepEqual(changePreviewQuantity(cart, 'snack', -1), { extra: 2 })
  assert.deepEqual(cart, { snack: 1, extra: 2 })
})

test('FR-010: removing the last preview item empties the cart without negative quantities', () => {
  const cart = changePreviewQuantity({}, 'snack', 1)
  const empty = changePreviewQuantity(cart, 'snack', -1)
  assert.deepEqual(empty, {})
  assert.deepEqual(changePreviewQuantity(empty, 'snack', -1), {})
})
