import { itemChoices, allowsSwaminarayan, selectionKey, selectionLabels } from '../src/menuChoices.ts'
// FR-010/012/013, NFR-007: price only from D1. This endpoint never creates an order.
// Owner decision: 13% HST added to every menu item, rounded once on the subtotal.
type Selection = { id: string; quantity: number; choice?: string; swaminarayan?: boolean; instructions?: string }
export type MenuRow = { id: string; name: string; base_price_cents: number; is_out_of_stock: number }
const MAX_BODY_BYTES = 8192

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function quoteCart(request: Request, db: D1Database | ((ids: string[]) => Promise<MenuRow[]>)): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } })
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ error: 'Send cart items as JSON.' }, 415)
  }
  let body: unknown
  try {
    const reader = request.body?.getReader()
    if (!reader) return json({ error: 'Choose at least one item.' }, 400)
    const chunks: Uint8Array[] = []
    let size = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BODY_BYTES) {
        await reader.cancel()
        return json({ error: 'Cart request is too large.' }, 413)
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
    body = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return json({ error: 'Cart request is invalid.' }, 400)
  }
  if (!body || typeof body !== 'object' || !('items' in body) || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
    return json({ error: 'Choose between 1 and 50 different items.' }, 400)
  }
  const selections: Selection[] = []
  const seen = new Set<string>()
  for (const item of body.items) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(item.id) ||
      !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99 || (item.id === 'pop' && item.choice === undefined) || (item.choice !== undefined && (typeof item.choice !== 'string' || !itemChoices(item.id).includes(item.choice)))) {
      return json({ error: 'Choose a valid item/option combination and a quantity from 1 to 99; duplicate combinations are not allowed.' }, 400)
    }
    if ((item.swaminarayan !== undefined && typeof item.swaminarayan !== 'boolean') ||
      (item.swaminarayan === true && !allowsSwaminarayan(item.id)) ||
      (item.instructions !== undefined && (typeof item.instructions !== 'string' || item.instructions.length > 300 || [...item.instructions].some(character => { const code = character.charCodeAt(0); return (code < 32 && ![9, 10, 13].includes(code)) || code === 127 })))) {
      return json({ error: 'Check the preparation option and keep special instructions to 300 characters.' }, 400)
    }
    const selection = { id: item.id, quantity: item.quantity, ...(item.choice ? { choice: item.choice } : {}), ...(item.swaminarayan ? { swaminarayan: true } : {}), ...(item.instructions?.trim() ? { instructions: item.instructions.trim() } : {}) }
    const key = selectionKey(selection.id, selection.choice, selection)
    if (seen.has(key)) return json({ error: 'Duplicate item selections are not allowed.' }, 400)
    seen.add(key)
    selections.push(selection)
  }
  try {
    const placeholders = selections.map(() => '?').join(',')
    const result = typeof db === 'function'
      ? { success: true, results: await db(selections.map(item => item.id)) }
      : await db.prepare(`
      SELECT m.id, m.name, m.base_price_cents, m.is_out_of_stock
      FROM menu_items m JOIN menu_categories c ON c.id = m.category_id
      WHERE m.id IN (${placeholders}) AND m.is_active = 1 AND c.is_active = 1
    `).bind(...selections.map(item => item.id)).all<MenuRow>()
    if (!result.success || !Array.isArray(result.results)) throw new Error('Menu query failed')
    const rows = new Map(result.results.map(row => [row.id, row]))
    if (selections.some(item => !rows.has(item.id) || rows.get(item.id)!.is_out_of_stock !== 0)) {
      return json({ error: 'An item is unavailable. Please update your cart before continuing.' }, 409)
    }
    const lines = selections.map(item => {
      const row = rows.get(item.id)!
      if (!Number.isSafeInteger(row.base_price_cents) || row.base_price_cents < 0 || !row.name) throw new Error('Invalid menu price')
      const lineTotalCents = row.base_price_cents * item.quantity
      if (!Number.isSafeInteger(lineTotalCents)) throw new Error('Invalid line total')
      return { id: row.id, name: row.name, selectedOptions: selectionLabels(item), quantity: item.quantity, unitPriceCents: row.base_price_cents, lineTotalCents }
    })
    const subtotalCents = lines.reduce((total, line) => total + line.lineTotalCents, 0)
    // Integer arithmetic: positive CAD half-cents round up, once per cart.
    if (!Number.isSafeInteger(subtotalCents * 13 + 50)) throw new Error('Invalid subtotal')
    const taxCents = Math.floor((subtotalCents * 13 + 50) / 100)
    const totalCents = subtotalCents + taxCents
    if (!Number.isSafeInteger(totalCents)) throw new Error('Invalid total')
    return json({ currency: 'CAD', lines, subtotalCents, taxCents, totalCents, taxRatePercent: 13, checkoutEnabled: false })
  } catch {
    return json({ error: 'We cannot verify your cart right now. Please try again later.' }, 503)
  }
}
