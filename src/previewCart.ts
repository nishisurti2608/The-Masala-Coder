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
  return items.reduce((sum, item) => sum + previewLineCents(item.price, cart[item.id] ?? 0), 0)
}
