import { KitchenLineOptions } from './KitchenLineOptions'
import { useEffect, useState } from 'react'
import { cad, kitchenLabel, kitchenTime } from './kitchenHistory'

type Summary = { is_loyal_customer: boolean; customer_paid_order_count: number; id: string; order_number: string; customer_name: string; created_at: string; requested_ready_at: string | null; payment_state: string; kitchen_status: string | null; total_cents: number }
type HistoricalOrder = Summary & { customer_phone: string; customer_email: string; pickup_type: string; selected_window_start: string | null; selected_window_end: string | null; subtotal_cents: number; tax_cents: number; payment_verified_at: string | null; updated_at: string }
type Line = { id: string; item_name_snapshot: string; quantity: number; unit_price_cents: number; line_total_cents: number; selected_options_json: string; payment_attempt_id?: string }
type Payment = { id: string; purpose: string; state: string; amount_cents: number; stripe_checkout_session_id: string | null; stripe_payment_intent_id: string | null; created_at: string; updated_at: string }
type Event = { kind?: string; previous_ready_at?: string; new_ready_at?: string; id: string; previous_status: string | null; new_status: string; actor_type: string; created_at: string }
type Detail = { order: HistoricalOrder; lines: Line[]; payments: Payment[]; attemptLines: Line[]; events: Event[] }

function SavedLines({ lines }: { lines: Line[] }) {
  return <ul className="history-items">{lines.map(line => <li key={line.id}><strong>{line.quantity} × {line.item_name_snapshot}</strong><span>{cad(line.unit_price_cents)} each · {cad(line.line_total_cents)}</span><KitchenLineOptions json={line.selected_options_json} /></li>)}</ul>
}

export function KitchenOrderHistory({ onSessionExpired, initialOrderId = '' }: { onSessionExpired: () => void; initialOrderId?: string }) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [list, setList] = useState<{ orders: Summary[]; hasMore: boolean } | null>(null)
  const [selected, setSelected] = useState(initialOrderId)
  const [storedDetail, setDetail] = useState<Detail | null>(null)
  const detail = storedDetail?.order.id === selected ? storedDetail : null
  const [listError, setListError] = useState('')
  const [detailError, setDetailError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setList(null); setListError('')
      try {
        const response = await fetch(`/api/kitchen/history?${new URLSearchParams({ q: query, page: String(page) })}`, { cache: 'no-store', signal: controller.signal })
        if (response.status === 401) { onSessionExpired(); return }
        const data = await response.json()
        if (!response.ok) throw new Error(data.error ?? 'History unavailable.')
        if (!controller.signal.aborted) setList(data)
      } catch (error) { if (!controller.signal.aborted) setListError(error instanceof Error ? error.message : 'History unavailable.') }
    }
    void load()
    return () => controller.abort()
  }, [query, page, revision, onSessionExpired])
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setDetail(null); setDetailError('')
      if (!selected) return
      try {
        const response = await fetch(`/api/kitchen/history/${encodeURIComponent(selected)}`, { cache: 'no-store', signal: controller.signal })
        if (response.status === 401) { onSessionExpired(); return }
        const data = await response.json()
        if (!response.ok) throw new Error(data.error ?? 'Order details unavailable.')
        if (!controller.signal.aborted) setDetail(data)
      } catch (error) { if (!controller.signal.aborted) setDetailError(error instanceof Error ? error.message : 'Order details unavailable.') }
    }
    void load()
    return () => controller.abort()
  }, [selected, revision, onSessionExpired])
  return <section className="kitchen-history" aria-labelledby="history-heading">
    <div className="history-heading"><div><h2 id="history-heading">Order history & troubleshooting</h2><p>All saved test checkouts, including picked-up orders and incomplete payments. Times use America/Toronto. History does not create a kitchen ticket.</p></div><button type="button" className="kitchen-secondary" onClick={() => setRevision(value => value + 1)}>Refresh history</button></div>
    <form className="history-search" onSubmit={event => { event.preventDefault(); const value = String(new FormData(event.currentTarget).get('search') ?? '').trim(); setSelected(''); setPage(0); setQuery(value); setRevision(value => value + 1) }}><label htmlFor="history-search">Find by order number, customer name, phone or email</label><div><input id="history-search" name="search" maxLength={100} type="search" placeholder="Search all saved test orders" /><button className="button-dark" type="submit">Search history</button></div></form>
    {listError && <p className="kitchen-error" role="alert">{listError} Use Refresh history to try again.</p>}
    {!list && !listError && <p role="status">Loading history…</p>}
    {list && <><p>{query ? `Results for “${query}”` : 'Newest first'} · page {page + 1}</p><div className="history-list">{list.orders.length === 0 ? <p>No saved test checkouts found.</p> : list.orders.map(order => <button type="button" className="history-summary" aria-pressed={selected === order.id} key={order.id} onClick={() => setSelected(order.id)}><strong>{order.order_number} · {order.customer_name}</strong>{order.is_loyal_customer && <span className="kitchen-loyal-badge">Loyal customer · {order.customer_paid_order_count} paid orders</span>}<span>Created: {kitchenTime(order.created_at)}</span><span>Payment: {kitchenLabel(order.payment_state)} · Kitchen: {kitchenLabel(order.kitchen_status)}</span><span>{cad(order.total_cents)} CAD · View details →</span></button>)}</div><nav className="history-pagination" aria-label="Order history pages"><button className="kitchen-secondary" type="button" disabled={page === 0} onClick={() => { setSelected(''); setPage(value => value - 1) }}>Previous</button><button className="kitchen-secondary" type="button" disabled={!list.hasMore} onClick={() => { setSelected(''); setPage(value => value + 1) }}>Next</button></nav></>}
    {selected && <section className="history-detail" aria-label="Selected order details"><div className="history-heading"><h3>Order details</h3><button type="button" className="kitchen-secondary" onClick={() => setSelected('')}>Close details</button></div>{detailError && <p className="kitchen-error" role="alert">{detailError}</p>}{!detail && !detailError && <p role="status">Loading order details…</p>}{detail && <>
      <h3>{detail.order.order_number}</h3>{detail.order.is_loyal_customer && <p className="kitchen-loyal-badge">Loyal customer · {detail.order.customer_paid_order_count} paid orders</p>}<p><strong>Payment: {kitchenLabel(detail.order.payment_state)} · Kitchen: {kitchenLabel(detail.order.kitchen_status)}</strong></p>
      {detail.order.payment_state !== 'paid' && <p className="kitchen-error">This record is not currently verified as paid. A saved checkout or payment attempt is not proof of payment. Do not prepare it or ask for another payment without checking the saved payment references.</p>}
      <dl className="history-facts"><div><dt>Customer</dt><dd>{detail.order.customer_name}</dd></div><div><dt>Mobile</dt><dd>{detail.order.customer_phone}</dd></div><div><dt>Email</dt><dd>{detail.order.customer_email}</dd></div><div><dt>Checkout created</dt><dd>{kitchenTime(detail.order.created_at)}</dd></div><div><dt>Payment verified</dt><dd>{kitchenTime(detail.order.payment_verified_at)}</dd></div><div><dt>Pickup type</dt><dd>{detail.order.pickup_type.toUpperCase()}</dd></div><div><dt>Ready estimate</dt><dd>{kitchenTime(detail.order.requested_ready_at)}</dd></div>{detail.order.pickup_type === 'scheduled' && <div><dt>Selected pickup window</dt><dd>{kitchenTime(detail.order.selected_window_start)} – {kitchenTime(detail.order.selected_window_end)}</dd></div>}<div><dt>Last order update</dt><dd>{kitchenTime(detail.order.updated_at)}</dd></div></dl>
      <h4>Confirmed order items</h4>{detail.lines.length ? <SavedLines lines={detail.lines} /> : <p>No confirmed kitchen items were saved. Check the payment attempt below.</p>}
      <dl className="history-facts"><div><dt>Subtotal</dt><dd>{cad(detail.order.subtotal_cents)}</dd></div><div><dt>HST</dt><dd>{cad(detail.order.tax_cents)}</dd></div><div><dt>Order total (CAD)</dt><dd>{cad(detail.order.total_cents)}</dd></div></dl>
      <h4>Order timeline</h4>{detail.events.length ? <ol className="history-timeline">{detail.events.map(event => <li key={event.id}><strong>{event.kind === 'pickup_time' ? 'Pickup estimate updated' : kitchenLabel(event.new_status)}</strong> · {kitchenTime(event.created_at)}<span>{event.actor_type === 'admin' ? 'Shared kitchen account' : 'System / verified payment'}{event.kind === 'pickup_time' ? ` · ${kitchenTime(event.previous_ready_at ?? null)} → ${kitchenTime(event.new_ready_at ?? null)}` : event.previous_status ? ` · from ${kitchenLabel(event.previous_status)}` : ''}</span></li>)}</ol> : <p>No kitchen status changes recorded.</p>}
      <h4>Saved payment attempts</h4><p>These are saved server records, not a live Stripe reconciliation. No card details are stored.</p>{detail.payments.length ? detail.payments.map(payment => <details className="history-payment" key={payment.id}><summary>{kitchenLabel(payment.purpose)} · {kitchenLabel(payment.state)} · {cad(payment.amount_cents)} CAD</summary><dl className="history-facts"><div><dt>Attempt reference</dt><dd>{payment.id}</dd></div><div><dt>Created</dt><dd>{kitchenTime(payment.created_at)}</dd></div><div><dt>Last payment update</dt><dd>{kitchenTime(payment.updated_at)}</dd></div><div><dt>Stripe Checkout reference</dt><dd>{payment.stripe_checkout_session_id ?? 'Not recorded'}</dd></div><div><dt>Stripe payment reference</dt><dd>{payment.stripe_payment_intent_id ?? 'Not recorded'}</dd></div></dl><h4>Items saved for this attempt</h4><SavedLines lines={detail.attemptLines.filter(line => line.payment_attempt_id === payment.id)} /></details>) : <p>No saved payment attempts.</p>}
    </>}</section>}
    <p className="kitchen-sound-note">History shows saved order records; it is not a backup. Retention and backup/restore procedures still need to be completed before launch.</p>
  </section>
}
