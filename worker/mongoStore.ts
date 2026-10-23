import { MongoClient } from 'mongodb'
import type { ClientSession, Db, Document } from 'mongodb'

export type MongoEnv = { MONGODB_URI?: string; MONGODB_DATABASE?: string; STORAGE_PROVIDER?: string }
export type Row = Document & { _id: string | number }
export const mongoCollections = ['restaurant_settings', 'business_hours', 'menu_categories', 'menu_items', 'modifier_groups', 'modifier_options', 'menu_item_modifier_groups', 'combo_components', 'promotions', 'admin_credentials', 'admin_sessions', 'orders', 'order_lines', 'payment_attempts', 'payment_attempt_lines', 'stripe_events', 'order_status_events', 'dashboard_heartbeats', 'test_checkout_requests', 'kitchen_login_attempts'] as const
export const mongoRuntimeCollections = [...mongoCollections,'email_outbox','order_tracking_tokens','lookup_rate_limits'] as const
export function customerKey(email: string): string { return email.trim().toLowerCase() }

export class MongoStore {
  readonly db: Db
  readonly prefix: string
  constructor(db: Db, prefix = '') { this.db = db; this.prefix = prefix }
  collection(name: string) { return this.db.collection<Row>(this.prefix + name) }
  async transaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = this.db.client.startSession()
    try {
      return await session.withTransaction(() => work(session), { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, readPreference: 'primary', maxCommitTimeMS: 10000 })
    } finally { await session.endSession() }
  }
  async loyalty(email: string): Promise<{ customer_paid_order_count: number; is_loyal_customer: boolean }> {
    const count = email.trim() ? await this.collection('orders').countDocuments({ is_test: 1, payment_state: 'paid', customer_key: customerKey(email) }) : 0
    return { customer_paid_order_count: count, is_loyal_customer: count > 5 }
  }
  async heartbeatConnected(now = Date.now()): Promise<boolean> {
    const row = await this.collection('dashboard_heartbeats').findOne({ _id: 1 })
    const age = now - Date.parse(row?.last_seen_at ?? '')
    return Number.isFinite(age) && age >= 0 && age <= 90000
  }
  async ensureIndexes() {
    for (const name of mongoRuntimeCollections) {
      try { await this.db.createCollection(this.prefix + name) }
      catch (error) { if (!(error && typeof error === 'object' && 'code' in error && error.code === 48)) throw error }
    }
    await this.collection('email_outbox').createIndex({ state:1,next_attempt_at:1,created_at:1 })
    await this.collection('order_tracking_tokens').createIndex({ expires_at:1 })
    await this.collection('orders').createIndex({ is_test:1,created_at:-1,_id:-1 })
    await this.collection('orders').createIndex({ order_number: 1 }, { unique: true })
    await this.collection('orders').createIndex({ is_test: 1, payment_state: 1, kitchen_status: 1, created_at: -1 })
    await this.collection('orders').createIndex({ is_test: 1, customer_key: 1, payment_state: 1 })
    await this.collection('payment_attempts').createIndex({ stripe_checkout_session_id: 1 }, { unique: true, partialFilterExpression: { stripe_checkout_session_id: { $type: 'string' } } })
    await this.collection('payment_attempts').createIndex({ order_id: 1 })
    await this.collection('payment_attempt_lines').createIndex({ payment_attempt_id: 1 })
    await this.collection('order_lines').createIndex({ order_id: 1 })
    await this.collection('order_status_events').createIndex({ order_id: 1, created_at: 1 })
    await this.collection('admin_sessions').createIndex({ token_hash: 1 }, { unique: true })
    await this.collection('admin_sessions').createIndex({ expires_at: 1 })
    await this.collection('admin_credentials').createIndex({ username: 1 }, { unique: true })
    await this.collection('test_checkout_requests').createIndex({ order_id: 1 }, { unique: true })
    await this.collection('test_checkout_requests').createIndex({ attempt_id: 1 }, { unique: true })
  }
}

export async function connectMongo(env: MongoEnv): Promise<{ client: MongoClient; store: MongoStore }> {
  if (!env.MONGODB_URI || env.MONGODB_DATABASE !== 'tmc_sandbox') throw new Error('MongoDB sandbox settings missing')
  const url = new URL(env.MONGODB_URI)
  if (url.protocol !== 'mongodb+srv:' || !url.hostname.endsWith('.mongodb.net') || !url.username || !url.password) throw new Error('Atlas TLS configuration required')
  for (const key of url.searchParams.keys()) if (/^(tls|ssl)/i.test(key)) throw new Error('Custom TLS options are forbidden')
  const client = new MongoClient(env.MONGODB_URI, { serverSelectionTimeoutMS: 7000, connectTimeoutMS: 7000, socketTimeoutMS: 10000, maxPoolSize: 2, minPoolSize: 0, retryWrites: true, writeConcern: { w: 'majority' }, readConcern: { level: 'majority' }, appName: 'tmc-sandbox-worker' })
  try { await client.connect(); return { client, store: new MongoStore(client.db(env.MONGODB_DATABASE)) } }
  catch { await client.close().catch(() => {}); throw new Error('MongoDB connection unavailable') }
}

export function fields(row: Document, names: string[]): Document { return Object.fromEntries(names.map(name => [name, row[name] ?? null])) }
export function utcTimestamp(value: string): string { return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? value.replace(' ', 'T') + 'Z' : value }
