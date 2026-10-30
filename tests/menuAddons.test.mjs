import assert from 'node:assert/strict'
import test from 'node:test'
import { menuAddonGroups, toggleAddon, addConfiguredItem } from '../src/menuAddons.ts'
import { cartSelections } from '../src/menuChoices.ts'
import { previewSubtotalCents } from '../src/previewCart.ts'
import { readMenuSnapshot } from '../scripts/menu-snapshot.mjs'
const items = await readMenuSnapshot()
const bhaji = items.find(item => item.id === 'pav-bhaji')

test('FR-010: screenshot groups use approved menu prices and beverage selection permits at most three', () => {
  const groups = menuAddonGroups(bhaji, items)
  assert.deepEqual(groups.map(group => [group.title, group.limit]), [['Extra', 1], ['Preparation Addition', 1], ['Chutney', 1], ['Recommended Beverages', 3]])
  assert.equal(groups[0].options[0].price, 1.99)
  assert.equal(groups[1].options[0].price, 1)
  assert.equal(groups[2].options[0].price, 1.49)
  const beverages = groups[3]
  assert.deepEqual(beverages.options.map(option => option.name), ['Masala Chai', 'Thums Up', 'Water Bottle', 'Diet Coke', 'Fanta', 'Coke Classic'])
  let selected = []
  for (const option of beverages.options) selected = toggleAddon(selected, option.key, beverages)
  assert.equal(selected.length, 3)
  const old = selected
  selected = toggleAddon(selected, selected[0], beverages)
  assert.equal(old.length, 3)
  assert.equal(selected.length, 2)
  assert.equal(toggleAddon(selected, beverages.options[3].key, beverages).length, 3)
  assert.deepEqual(menuAddonGroups(items.find(item => item.id === 'pop'), items), [])
  assert.deepEqual(menuAddonGroups(items.find(item => item.id === 'butter-bun'), items), [])
})

test('FR-010: main item and optional extras are added together with retained spice, explicit Pop flavour and cent totals', () => {
  const cart = { water: 1 }
  const next = addConfiguredItem(cart, 'pav-bhaji', 'Spicy', [{ id: 'extra-cheese' }, { id: 'butter-bun' }, { id: 'garlic-chutney' }, { id: 'tea' }, { id: 'water' }, { id: 'pop', choice: 'Diet Coke' }])
  assert.deepEqual(cart, { water: 1 })
  assert.equal(previewSubtotalCents(items, next), 1993)
  const selections = cartSelections(next)
  assert.ok(selections.some(line => line.id === 'pop' && line.choice === 'Diet Coke'))
  assert.ok(selections.some(line => line.id === 'garlic-chutney' && line.choice === 'Spicy'))
  assert.ok(selections.some(line => line.id === 'water' && line.quantity === 2 && !line.choice))
})
