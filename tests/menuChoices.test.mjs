import assert from 'node:assert/strict'
import test from 'node:test'
import { cartSelections, itemQuantity, selectionKey, upgradeSelection } from '../src/menuChoices.ts'
import { previewSubtotalCents } from '../src/previewCart.ts'

test('FR-010: mixed pop flavours retain their own quantities while the menu shows the combined count', () => {
  const cart = { [selectionKey('pop', 'Diet Coke')]: 1, [selectionKey('pop', 'Fanta')]: 2 }
  assert.equal(itemQuantity(cart, 'pop'), 3)
  assert.equal(previewSubtotalCents([{ id: 'pop', price: 1.49 }], cart), 447)
  assert.deepEqual(cartSelections(cart), [{ id: 'pop', choice: 'Diet Coke', quantity: 1 }, { id: 'pop', choice: 'Fanta', quantity: 2 }])
})
test('FR-010: an explicit upgrade replaces just the added single and preserves other selections', () => {
  const cart = { 'vada-pav-one': 2, 'vada-pav-two': 1, water: 1 }
  assert.deepEqual(upgradeSelection(cart, 'vada-pav-one', 'vada-pav-two'), { 'vada-pav-one': 1, 'vada-pav-two': 2, water: 1 })
  assert.equal(cart['vada-pav-one'], 2)
  assert.equal(upgradeSelection(cart, 'missing', 'vada-pav-two'), cart)
  const spicy = selectionKey('pav-bhaji', 'Spicy')
  assert.deepEqual(cartSelections(upgradeSelection({ [spicy]: 1 }, spicy, selectionKey('pav-bhaji-tava-pulao', 'Spicy'))), [{ id: 'pav-bhaji-tava-pulao', choice: 'Spicy', quantity: 1 }])
})

test('Owner choice: puff and samosa dishes have no spice options; other food choices and Pop remain available', async () => {
  const { readMenuSnapshot } = await import('../scripts/menu-snapshot.mjs')
  const { itemChoices } = await import('../src/menuChoices.ts')
  for (const item of await readMenuSnapshot()) {
    if (/puff|samosa/i.test(item.name) || ['spicy-dip', 'cheddar-cheese-slice'].includes(item.id)) assert.deepEqual(itemChoices(item.id), [], item.id)
    else if (item.category !== 'Drinks') assert.deepEqual(itemChoices(item.id), ['Mild', 'Spicy', 'Extra Indian Spicy'], item.id)
  }
  assert.deepEqual(itemChoices('pop'), ['Diet Coke', 'Fanta', 'Coke Classic'])
  for (const id of ['tea', 'water', 'thums-up']) assert.deepEqual(itemChoices(id), [])
})


test('FR-010: dietary options and free text stay distinct in the cart and survive an explicit pair upgrade', async () => {
  const { selectionParts, allowsSwaminarayan } = await import('../src/menuChoices.ts')
  const preferences = { swaminarayan: true, instructions: 'Pack separately ~ | % <b>please</b>\nThank you' }
  const key = selectionKey('dabeli-one', 'Mild', preferences)
  assert.deepEqual(selectionParts(key), { id: 'dabeli-one', choice: 'Mild', ...preferences })
  const pair = selectionKey('dabeli-two', 'Mild', selectionParts(key))
  assert.deepEqual(cartSelections(upgradeSelection({ [key]: 1, 'dabeli-one': 1 }, key, pair)), [{ id: 'dabeli-one', quantity: 1 }, { id: 'dabeli-two', choice: 'Mild', ...preferences, quantity: 1 }])
  assert.equal(allowsSwaminarayan('samosa-two'), true)
  assert.equal(allowsSwaminarayan('dabeli-two'), true)
  assert.equal(allowsSwaminarayan('aloo-puff'), false)
  assert.equal(allowsSwaminarayan('chole-samosa-chaat'), false)
})
