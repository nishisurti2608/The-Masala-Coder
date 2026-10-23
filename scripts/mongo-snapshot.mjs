import { createHash } from 'node:crypto'
import { readdir } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { mongoCollections, customerKey, utcTimestamp } from '../worker/mongoStore.ts'

const omitted = new Set(['admin_sessions', 'dashboard_heartbeats', 'kitchen_login_attempts'])
export function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]))
  return value
}
export const fingerprint = value => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex')
export function snapshot(sql) {
  if (sql.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Source foreign keys are inconsistent')
  const result = {}
  sql.exec('BEGIN')
  try {
    for (const table of mongoCollections) {
      const rows = omitted.has(table) ? [] : sql.prepare(`SELECT * FROM ${table}`).all()
      result[table] = rows.map(source => {
        const row = { ...source }
        for (const key of Object.keys(row)) if (typeof row[key] === 'string' && (key.endsWith('_at') || key.endsWith('_start') || key.endsWith('_end'))) row[key] = utcTimestamp(row[key])
        const id = row.id ?? row.event_id ?? row.token_hash ?? row.weekday ?? (table === 'menu_item_modifier_groups' ? JSON.stringify([row.menu_item_id,row.modifier_group_id]) : table === 'combo_components' ? JSON.stringify([row.combo_item_id,row.component_item_id]) : undefined)
        if (id === undefined) throw new Error('Source row has no stable identity')
        if (table === 'orders') row.customer_key = customerKey(row.customer_email)
        return { ...row, _id: id }
      }).sort((a,b) => String(a._id).localeCompare(String(b._id)))
    }
    for (const order of result.orders) {
      if (![order.subtotal_cents, order.tax_cents, order.total_cents].every(value => Number.isSafeInteger(value) && value >= 0) || order.total_cents !== order.subtotal_cents + order.tax_cents) throw new Error('Source order amounts are inconsistent')
      if (order.payment_state === 'paid' && !result.order_lines.some(line => line.order_id === order.id)) throw new Error('Paid source order has no saved items')
    }
    sql.exec('COMMIT')
    return result
  } catch (error) { sql.exec('ROLLBACK'); throw error }
}
export async function sourceDatabase() {
  const directory = new URL('../.wrangler/state/v3/d1/miniflare-D1DatabaseObject/', import.meta.url)
  const candidates = []
  for (const name of await readdir(directory)) {
    if (!name.endsWith('.sqlite')) continue
    const db = new DatabaseSync(new URL(name, directory), { readOnly: true })
    try { if (db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name='orders'").get().count && db.prepare('SELECT COUNT(*) AS count FROM menu_items').get().count === 43) candidates.push(db); else db.close() }
    catch { db.close() }
  }
  if (candidates.length !== 1) { candidates.forEach(db => db.close()); throw new Error('Cannot uniquely identify the original local database') }
  return candidates[0]
}
