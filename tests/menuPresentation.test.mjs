import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { menuPhoto } from '../src/menuPresentation.ts'
import { readMenuSnapshot } from '../scripts/menu-snapshot.mjs'

const manifest = JSON.parse(await readFile('public/images/menu/manifest.json', 'utf8'))

test('FR-010/012: all imported photos are optimized WebP assets and all 42 matches use existing menu IDs', async () => {
  const items = await readMenuSnapshot()
  const ids = new Set(items.map(item => item.id))
  const matched = new Set()
  assert.equal(manifest.length, 49)
  for (const photo of manifest) {
    const bytes = await readFile(`public${photo.path}`)
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    assert.ok(bytes.length < 250_000, photo.source)
    for (const id of photo.itemIds) {
      assert.ok(ids.has(id), id)
      assert.ok(!matched.has(id), `Duplicate photo assignment: ${id}`)
      matched.add(id)
      const item = items.find(item => item.id === id)
      const original = { ...item }
      assert.equal(menuPhoto(item), photo.path)
      assert.deepEqual(item, original)
    }
  }
  assert.equal(matched.size, 42)
  assert.deepEqual([...matched].sort(), [...ids].sort())
})

test('FR-012: correct portion photos replace legacy images; unmatched assets do not create menu entries', () => {
  assert.equal(menuPhoto({ id: 'vada-pav-one' }), '/images/menu/vadapau.webp')
  assert.equal(menuPhoto({ id: 'vada-pav-two' }), '/images/menu/vadapau-2-pieces.webp')
  assert.equal(menuPhoto({ id: 'fried-rice' }), '/images/menu/sezwan-rice.webp')
  assert.equal(menuPhoto({ id: 'veg-noodles' }), '/images/menu/veg-noodels.webp')
  assert.equal(menuPhoto({ id: 'paneer-royal', image: '/images/paneer-royal.webp' }), '/images/menu/paneer-royal-burger.webp')
  assert.equal(menuPhoto({ id: 'unknown-item', image: '/images/fallback.webp' }), '/images/fallback.webp')
  for (const id of ['cheese-vadapau', 'chinese-combo', 'chinese-bhel']) assert.equal(menuPhoto({ id }), undefined)
})
