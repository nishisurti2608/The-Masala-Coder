import { useEffect, useState, useSyncExternalStore } from 'react'
import { OrderTracker } from './OrderTracker'
import type { OrderStatus } from './orderTracking'

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}
const currentToken = () => window.location.hash.slice('#payment/'.length)
export function TestPaymentStatus() {
  const token = useSyncExternalStore(subscribe, currentToken)
  const [result, setResult] = useState<{ token: string; status: OrderStatus | null; error: string; updated: string | null } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const check = async () => {
      try {
        const response = await fetch('/api/test/order-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }), cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Order status is unavailable.')
        if (!controller.signal.aborted) setResult({ token, status: data, error: '', updated: new Date().toISOString() })
      } catch (failure) {
        if (!controller.signal.aborted) setResult(previous => ({ token, status: previous?.token === token ? previous.status : null, updated: previous?.token === token ? previous.updated : null, error: failure instanceof Error ? failure.message : 'Order status is unavailable.' }))
      }
      if (!controller.signal.aborted) timer = setTimeout(() => { void check() }, 5000)
    }
    void check()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [token])
  const visible = result?.token === token ? result : null
  return <OrderTracker status={visible?.status ?? null} error={visible?.error ?? ''} lastUpdated={visible?.updated ?? null} />
}
