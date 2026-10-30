import { selectionParts } from './menuChoices.ts'
// FR-010: preview menu selections only. The server must price any future checkout.
export type PreviewCart = Record<string, number>

export function changePreviewQuantity(cart: PreviewCart, id: string, change: 1 | -1): PreviewCart {
  const next = { ...cart }
  const quantity = (next[id] ?? 0) + change
  if (quantity <= 0) delete next[id]
  else next[id] = quantity
  return next
}

export function previewLineCents(price: number, quantity: number): number {
  return Math.round(price * 100) * quantity
}

export function previewSubtotalCents(items: readonly { id: string; price: number }[], cart: PreviewCart): number {
  return Object.entries(cart).reduce((sum, [key, quantity]) => {
    const item = items.find(item => item.id === selectionParts(key).id)
    return sum + (item ? previewLineCents(item.price, quantity) : 0)
  }, 0)
}
