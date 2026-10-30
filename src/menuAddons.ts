import type { ItemPreferences } from './menuChoices.ts'
import { itemChoices, popChoices, selectionKey } from './menuChoices.ts'
import { changePreviewQuantity } from './previewCart.ts'
import type { PreviewCart } from './previewCart.ts'

export type AddonSelection = { id: string; choice?: string }
export type AddonOption = AddonSelection & { key: string; name: string; price: number }
export type AddonGroup = { title: string; limit: number; options: AddonOption[] }
type Item = { id: string; name: string; price: number; category?: string }

// Optional recommendations are ordinary, separately priced menu selections.
export function menuAddonGroups(item: Item, items: readonly Item[]): AddonGroup[] {
  if (!item.category || item.category === 'Extras' || item.category === 'Drinks') return []
  const option = (id: string, name?: string): AddonOption[] => {
    const entry = items.find(entry => entry.id === id)
    return entry ? [{ id, key: id, name: name ?? entry.name, price: entry.price }] : []
  }
  const pop = items.find(entry => entry.id === 'pop')
  const groups = [
    { title: 'Extra', limit: 1, options: option('extra-cheese', 'Amul Cheese') },
    { title: 'Preparation Addition', limit: 1, options: option('butter-bun', 'Extra Butter Bun') },
    ...(['pav-bhaji', 'tava-pulao', 'pav-bhaji-tava-pulao'].includes(item.id) ? [{ title: 'Chutney', limit: 1, options: option('garlic-chutney') }] : []),
    { title: 'Recommended Beverages', limit: 3, options: [
      ...option('tea', 'Masala Chai'), ...option('thums-up'), ...option('water'),
      ...(pop ? popChoices.map(choice => ({ id: 'pop', key: `pop:${choice}`, choice, name: choice, price: pop.price })) : []),
    ] },
  ]
  return groups.filter(group => group.options.length)
}
export function toggleAddon(selected: readonly string[], key: string, group: AddonGroup): string[] {
  if (!group.options.some(option => option.key === key)) return [...selected]
  if (selected.includes(key)) return selected.filter(value => value !== key)
  if (group.options.filter(option => selected.includes(option.key)).length >= group.limit) return [...selected]
  return [...selected, key]
}
export function addConfiguredItem(cart: PreviewCart, id: string, choice: string | undefined, addons: readonly AddonSelection[], preferences: ItemPreferences = {}): PreviewCart {
  let next = changePreviewQuantity(cart, selectionKey(id, choice, preferences), 1)
  for (const addon of addons) {
    const addonChoice = addon.choice ?? (itemChoices(addon.id).length ? choice : undefined)
    next = changePreviewQuantity(next, selectionKey(addon.id, addonChoice), 1)
  }
  return next
}
