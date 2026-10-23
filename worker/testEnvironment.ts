export type TestEnv = Env & {
  STORAGE_PROVIDER?: string
  STORAGE_MIGRATION?: string
  MONGODB_URI?: string
  MONGODB_DATABASE?: string
  EMAIL_MODE?: string
  RESEND_API_KEY?: string
  EMAIL_TEST_RECIPIENT?: string
  LOCAL_TEST_ENABLED?: string
  STRIPE_TEST_SECRET_KEY?: string
  STRIPE_TEST_WEBHOOK_SECRET?: string
}
export const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...extra } })
export const isLoopback = (request: Request) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(request.url).hostname)
export const localEnabled = (request: Request, env: TestEnv) => isLoopback(request) && env.LOCAL_TEST_ENABLED === 'true'
export const stripeConfigured = (env: TestEnv) => /^sk_test_[A-Za-z0-9]+$/.test(env.STRIPE_TEST_SECRET_KEY ?? '') && /^whsec_[A-Za-z0-9]+$/.test(env.STRIPE_TEST_WEBHOOK_SECRET ?? '')
export async function hash(value: string): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(byte => byte.toString(16).padStart(2, '0')).join('')
}
export function sameOrigin(request: Request): boolean {
  return request.headers.get('origin') === new URL(request.url).origin
}
export async function boundedJson(request: Request, max = 16384): Promise<Record<string, unknown>> {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') throw new Error('JSON required')
  const reader = request.body?.getReader()
  if (!reader) throw new Error('Body required')
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) { await reader.cancel(); throw new Error('Request too large') }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  const body: unknown = JSON.parse(new TextDecoder().decode(bytes))
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Object required')
  return body as Record<string, unknown>
}
export async function kitchenConnected(db: D1Database, now = Date.now()): Promise<boolean> {
  const row = await db.prepare('SELECT last_seen_at FROM dashboard_heartbeats WHERE id = 1').first<{ last_seen_at: string }>()
  const age = now - Date.parse(row?.last_seen_at ?? '')
  return Number.isFinite(age) && age >= 0 && age <= 90000
}
