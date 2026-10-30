// FR-010: free preparation/flavour choices, validated again by the server.
export const spiceChoices = ['Mild', 'Spicy', 'Extra Indian Spicy'] as const
export const popChoices = ['Diet Coke', 'Fanta', 'Coke Classic'] as const
const spicyItems = new Set(['amul-cheese-dabeli', 'dabeli-one', 'dabeli-two', 'vada-pav-one', 'vada-pav-two', 'pav-bhaji', 'tava-pulao', 'bhakhari-pizza', 'paneer-royal', 'spicy-paneer-royal', 'veggie-burger', 'spicy-veggie-burger', 'noodle-burger', 'peri-peri-fries', 'fries', 'manchurian', 'paneer-chilly', 'fried-rice', 'veg-noodles', 'pav-bhaji-tava-pulao', 'chole-kulcha', 'chole-rice', 'rajma-chawal', 'paneer-naan', 'paneer-rice', 'cheese-paneer-naan', 'chutney', 'extra-cheese', 'garlic-naan', 'extra-naan', 'extra-kulcha', 'garlic-chutney', 'butter-bun'])
export function itemChoices(id: string): readonly string[] {
  return id === 'pop' ? popChoices : spicyItems.has(id) ? spiceChoices : []
}
export type ItemPreferences = { swaminarayan?: boolean; instructions?: string }
const swaminarayanItems = new Set(['samosa-two', 'samosa-chaat', 'chole-samosa-chaat', 'dabeli-one', 'dabeli-two', 'amul-cheese-dabeli'])
export function allowsSwaminarayan(id: string): boolean { return swaminarayanItems.has(id) }
export function selectionKey(id: string, choice?: string, preferences: ItemPreferences = {}): string {
  const base = choice ? `${id}~${choice}` : id
  const instructions = preferences.instructions?.trim()
  const details = { ...(preferences.swaminarayan ? { swaminarayan: true } : {}), ...(instructions ? { instructions } : {}) }
  return Object.keys(details).length ? `${base}|${encodeURIComponent(JSON.stringify(details))}` : base
}
export function selectionParts(key: string): { id: string; choice?: string } & ItemPreferences {
  const [base, encoded] = key.split('|')
  const [id, choice] = base.split('~')
  let details: ItemPreferences = {}
  if (encoded) {
    try {
      const parsed = JSON.parse(decodeURIComponent(encoded))
      details = { ...(parsed.swaminarayan === true ? { swaminarayan: true } : {}), ...(typeof parsed.instructions === 'string' && parsed.instructions.trim() ? { instructions: parsed.instructions.trim() } : {}) }
    } catch { /* A malformed local selection cannot introduce unvalidated server options. */ }
  }
  return { id, ...(choice ? { choice } : {}), ...details }
}
export function selectionLabels(selection: { choice?: string } & ItemPreferences): string[] {
  return [...(selection.choice ? [selection.choice] : []), ...(selection.swaminarayan ? ['Swaminarayan'] : []), ...(selection.instructions?.trim() ? [`Special instructions: ${selection.instructions.trim()}`] : [])]
}
export function cartSelections(cart: Record<string, number>) {
  return Object.entries(cart).map(([key, quantity]) => ({ ...selectionParts(key), quantity }))
}
export function itemQuantity(cart: Record<string, number>, id: string): number {
  return cartSelections(cart).filter(line => line.id === id).reduce((sum, line) => sum + line.quantity, 0)
}
export function upgradeSelection(cart: Record<string, number>, from: string, to: string): Record<string, number> {
  if (!cart[from]) return cart
  const next = { ...cart }
  if (--next[from] === 0) delete next[from]
  next[to] = (next[to] ?? 0) + 1
  return next
}
