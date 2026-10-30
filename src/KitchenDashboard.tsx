import { KitchenLineOptions } from './KitchenLineOptions'
import { useCallback, useEffect, useRef, useState } from 'react'
import './KitchenDashboard.css'
import { OrderPickupTime } from './OrderPickupTime'
import { KitchenPickupControls } from './KitchenPickupControls'
import { KitchenSidebar } from './KitchenSidebar'
import { kitchenViews } from './kitchenNavigation'
import type { KitchenView } from './kitchenNavigation'
import { KitchenEmails } from './KitchenEmails'
import { kitchenTime } from './kitchenHistory'
import { KitchenOrderHistory } from './KitchenOrderHistory'
import { KitchenAlarm, unacceptedOrderCount } from './kitchenAlarm'

type Order = { is_loyal_customer: boolean; customer_paid_order_count: number; created_at: string; id: string; order_number: string; customer_name: string; total_cents: number; kitchen_status: 'new' | 'preparing' | 'ready'; requested_ready_at: string }
type Line = { order_id: string; item_name_snapshot: string; quantity: number; selected_options_json: string }
const nextStatus = { new: 'preparing', preparing: 'ready', ready: 'picked_up' } as const
const nextLabel = { new: 'Accept order & start preparing', preparing: 'Mark ready', ready: 'Mark picked up' }

async function api(path: string, body?: unknown) {
  const response = await fetch(`/api/kitchen/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(10000) })
  const data = await response.json()
  return { response, data }
}

export function KitchenDashboard() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [lines, setLines] = useState<Line[]>([])
  const [paused, setPaused] = useState(false)
  const [prepMinutes, setPrepMinutes] = useState(30)
  const [notice, setNotice] = useState('')
  const prepRequest = useRef<{minutes:number;requestId:string}|null>(null)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [busy, setBusy] = useState('')
  const [sound, setSound] = useState(false)
  const [view, setView] = useState<KitchenView>('overview')
  const [filter, setFilter] = useState('all')
  const [detailId, setDetailId] = useState('')
  const waitingCount = unacceptedOrderCount(orders)
  const newOrders = waitingCount > 0
  const lastHeartbeat = useRef(0)
  const refreshing = useRef(false)
  const alarm = useRef<KitchenAlarm | null>(null)
  const expireSession = useCallback(() => {
    alarm.current?.stop(); setOrders([]); setLines([]); setView('overview'); setDetailId(''); setSignedIn(false); setConnected(false)
  }, [])
  const refresh = useCallback(async () => {
    if (refreshing.current) return
    refreshing.current = true
    try {
      const { response, data } = await api('orders')
      if (response.status === 401) { expireSession(); return }
      if (!response.ok) throw new Error(data.error ?? 'Kitchen connection unavailable.')
      if (!Array.isArray(data.orders) || !Array.isArray(data.lines)) throw new Error('Could not read kitchen orders.')
      setSignedIn(true)
      setOrders(data.orders); setLines(data.lines); setPaused(data.orderingPaused); setPrepMinutes(data.prepMinutes)
      if (Date.now() - lastHeartbeat.current >= 30000) {
        const heartbeat = await api('heartbeat', {})
        if (!heartbeat.response.ok) throw new Error('Kitchen presence could not be saved.')
        lastHeartbeat.current = Date.now()
      }
      setConnected(true); setError('')
    } catch (failure) { setConnected(false); setError(failure instanceof Error ? failure.message : 'Kitchen connection lost.') }
    finally { refreshing.current = false }
  }, [expireSession])
  useEffect(() => {
    if (signedIn === false) return
    const initial = setTimeout(() => { void refresh() }, 0)
    const timer = setInterval(() => { void refresh() }, 5000)
    return () => { clearTimeout(initial); clearInterval(timer) }
  }, [signedIn, refresh])
  useEffect(() => {
    if (signedIn === true && newOrders) alarm.current?.start()
    else alarm.current?.stop()
  }, [signedIn, newOrders])
  useEffect(() => () => { alarm.current?.dispose() }, [])

  const enableAlarm = async () => {
    try {
      if (!alarm.current) alarm.current = new KitchenAlarm()
      await alarm.current.enable()
      setSound(true)
      if (newOrders) alarm.current.start()
      else alarm.current.preview()
    } catch (failure) {
      alarm.current?.stop()
      setSound(false)
      setError(failure instanceof Error ? failure.message : 'Could not enable alarm. Check laptop audio and try again.')
    }
  }

  const login = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const username = String(fields.get('username') ?? '')
    const password = String(fields.get('password') ?? '')
    setBusy('login'); setError('')
    try {
      const { response, data } = await api('login', { username, password })
      if (!response.ok) throw new Error(data.error)
      form.reset()
      lastHeartbeat.current = 0; setSignedIn(true)
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Sign-in failed.') }
    finally { setBusy('') }
  }
  const action = async (path: string, body: unknown) => {
    setBusy(path); setNotice('')
    try {
      const { response, data } = await api(path, body)
      if (!response.ok) throw new Error(data.error)
      if (path === 'pause') { setPaused(data.paused); setNotice(data.paused ? 'Kitchen offline: new pickup checkout is blocked. Continue preparing paid orders.' : 'Kitchen online: pickup checkout can resume during ordering hours.') }
      if (path === 'logout') expireSession()
      else await refresh()
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Change could not be saved.') }
    finally { setBusy('') }
  }

  const savePrepTime = async (minutes: number) => {
    if (!prepRequest.current || prepRequest.current.minutes !== minutes) prepRequest.current={minutes,requestId:crypto.randomUUID()}
    setBusy('prep-time'); setNotice(''); setError('')
    try {
      const {response,data}=await api('prep-time',prepRequest.current)
      if (response.status === 401) { expireSession(); return }
      if (!response.ok) throw new Error(data.error ?? 'Pickup time could not be saved.')
      prepRequest.current=null; setPrepMinutes(data.prepMinutes)
      setNotice(`Pickup estimate saved: ${data.prepMinutes} minutes. Updated ${data.updatedOrders} waiting/preparing orders and the estimate for new orders.`)
      await refresh()
    } catch(failure) {setError(failure instanceof Error?failure.message:'Pickup time could not be confirmed. Retry the same value to check safely.')}
    finally {setBusy('')}
  }

  const saveOrderPickupTime = async (change: {id:string;minutes:number;expectedReadyAt:string;requestId:string}) => {
    setBusy('order-pickup-time');setError('');setNotice('')
    try {
      const {response,data}=await api('order-pickup-time',change)
      if (response.status === 401) {expireSession();return false}
      if (response.status === 409) { await refresh(); setError(data.error); return true }
      if (!response.ok) throw new Error(data.error ?? 'Could not save this order pickup time.')
      setNotice(`Pickup time updated for this order only: ${new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',hour:'numeric',minute:'2-digit'}).format(new Date(data.readyAt))}. The customer tracker will update automatically.`)
      await refresh();return true
    }catch(failure){setError(failure instanceof Error?failure.message:'Pickup time could not be confirmed.');return false}
    finally{setBusy('')}
  }

  const counts = { new: waitingCount, preparing: orders.filter(order => order.kitchen_status === 'preparing').length, ready: orders.filter(order => order.kitchen_status === 'ready').length }
  const visibleOrders = view === 'overview' || filter === 'all' ? orders : orders.filter(order => order.kitchen_status === filter)
  const navigate = (next: KitchenView) => { setView(next); setDetailId('') }
  return <div className={`kitchen-layout ${signedIn === true ? 'is-signed-in' : ''}`} id="kitchen">
    {signedIn === true && <KitchenSidebar view={view} onNavigate={navigate} waiting={waitingCount} busy={!!busy} onSignOut={() => void action('logout', {})} />}
    <main className="kitchen-page">
    <header className="kitchen-header"><div><span className="kitchen-test-tag">LOCAL TEST ENVIRONMENT</span><h1>{signedIn === true ? kitchenViews.find(item => item.id === view)?.label : 'TMC Kitchen'}</h1><p>1725 Matheson Blvd Unit #3 · Mississauga · America/Toronto</p></div><a href="/#home" target="_blank" rel="noreferrer">Open storefront ↗</a></header>
    {error && <p role="alert" className="kitchen-error">{error}</p>}
    {signedIn !== true ? <section className="kitchen-login"><h2>Kitchen sign-in</h2><p>Sign in with the shared kitchen account. Your kitchen password is separate from your Stripe credentials.</p><form onSubmit={login}><label>Username<input type="text" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={40} /></label><label>Password<input type="password" name="password" autoComplete="current-password" required minLength={5} maxLength={128} /></label><button className="button-primary" disabled={!!busy} type="submit">{busy === 'login' ? 'Signing in…' : 'Sign in'}</button></form><p>First time or forgotten password? In the project terminal, run <code>npm run setup:kitchen</code> to set your local account.</p><p>Keep this dashboard open in one tab while testing checkout in another. No real payments are enabled.</p></section> : <>
      <section className="kitchen-toolbar" aria-label="Kitchen controls"><span className={connected ? 'kitchen-connected' : 'kitchen-disconnected'}>{connected ? '● Connected' : '● Connection lost'}</span><span>{paused ? 'Kitchen offline · new pickup orders stopped' : 'Kitchen online · pickup during ordering hours'}</span><button type="button" className="button-dark" disabled={!!busy || !connected} onClick={() => void action('pause', { paused: !paused })}>{paused ? 'Go online' : 'Go offline'}</button><button type="button" className="kitchen-secondary" onClick={() => void enableAlarm()}>{sound ? 'Test alarm' : 'Enable alarm'}</button><button type="button" className="kitchen-secondary" onClick={() => void action('logout', {})} disabled={!!busy}>Sign out</button></section>
      {notice && <p className="kitchen-notice" role="status">{notice}</p>}
      {view === 'settings' && <KitchenPickupControls minutes={prepMinutes} disabled={!!busy || !connected} onSave={minutes => void savePrepTime(minutes)} />}
      {!sound && <p className="kitchen-sound-note">Click Enable alarm once after opening this page. New paid test orders trigger a repeating alarm until every new order is accepted. Keep this tab open and your laptop volume on.</p>}
      {sound && <p className="kitchen-sound-note">Alarm enabled · sounds continuously while new orders are waiting for acceptance.</p>}
      {newOrders && <div className="kitchen-new-alert" role="status"><div><strong>{waitingCount} {waitingCount === 1 ? 'order needs' : 'orders need'} acceptance</strong><p>{sound ? 'Alarm continues until every new order is accepted. Use Accept order & start preparing on each ticket.' : 'Enable the alarm, then accept each new order using its ticket below.'}</p></div></div>}
      {!connected && <p className="kitchen-error">The list may be out of date. New test checkouts pause when the saved kitchen connection expires.</p>}
            {(view === 'overview' || view === 'orders') && <>
      <div className="kitchen-stats" aria-label="Current kitchen workload">{(['new','preparing','ready'] as const).map(status => <button type="button" key={status} className={`kitchen-stat stat-${status}`} onClick={() => { setFilter(status); setView('orders') }}><span>{status === 'new' ? 'Awaiting acceptance' : status === 'preparing' ? 'Preparing now' : 'Ready for pickup'}</span><strong>{counts[status]}</strong><small>View orders →</small></button>)}</div>
      <div className="kitchen-board-heading"><div><h2>{view === 'overview' ? 'Your live kitchen' : 'Live orders'}</h2><p>Only verified paid orders. Accept each new ticket to stop its alarm.</p></div>{view === 'orders' && <div className="kitchen-filters" role="group" aria-label="Filter live orders">{['all','new','preparing','ready'].map(status => <button type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>{status === 'all' ? 'All orders' : status === 'new' ? 'New' : status === 'preparing' ? 'Preparing' : 'Ready'}</button>)}</div>}</div>
      <section className="kitchen-orders" aria-label="Paid test orders">
        {visibleOrders.length === 0 ? <div className="kitchen-empty"><h2>{orders.length ? 'No orders in this stage' : 'No active paid test orders'}</h2><p>New verified paid orders appear here. Picked-up test orders remain stored and leave this active queue. Unpaid or unverified checkouts never appear here.</p></div> : visibleOrders.map(order => <article className={`kitchen-order status-${order.kitchen_status}`} key={order.id}>
          <div className="kitchen-order-heading"><strong>{order.order_number}</strong><span>{order.kitchen_status === 'new' ? 'New' : order.kitchen_status === 'preparing' ? 'Preparing' : 'Ready'}</span></div>
          <h2>{order.customer_name}</h2><p className="kitchen-created-time">Received {kitchenTime(order.created_at)}</p>{order.is_loyal_customer && <p className="kitchen-loyal-badge">Loyal customer · {order.customer_paid_order_count} paid orders</p>}<p className="kitchen-ready-time">ASAP · ready about {new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit' }).format(new Date(order.requested_ready_at))}</p>
          {order.kitchen_status !== 'ready' && <OrderPickupTime id={order.id} readyAt={order.requested_ready_at} disabled={!!busy || !connected} onSave={saveOrderPickupTime} />}
          <ul>{lines.filter(line => line.order_id === order.id).map((line, i) => <li key={i}><b>{line.quantity} ×</b> {line.item_name_snapshot}<KitchenLineOptions json={line.selected_options_json} /></li>)}</ul>
          <div className="kitchen-order-total"><span>Paid total (CAD)</span><strong>${(order.total_cents / 100).toFixed(2)}</strong></div>
          <button type="button" className="button-primary" disabled={!!busy || !connected} onClick={() => void action('status', { id: order.id, status: nextStatus[order.kitchen_status] })}>{nextLabel[order.kitchen_status]}</button><button type="button" className="kitchen-secondary kitchen-details-button" onClick={() => { setDetailId(order.id); setView('history') }}>View full order details</button>
        </article>)}
      </section>
      </>}
      {view === 'history' && <KitchenOrderHistory key={detailId || 'history'} initialOrderId={detailId} onSessionExpired={expireSession} />}
      {view === 'email' && <KitchenEmails onSessionExpired={expireSession} />}
      {view === 'settings' && <section className="kitchen-settings"><h2>Kitchen settings</h2><div className="kitchen-settings-grid"><article><h3>Order availability</h3><p>{paused ? 'Kitchen offline: new pickup checkout is stopped. Paid orders remain active.' : 'Test checkout is available only when the kitchen is connected, Stripe is configured and you have kept the kitchen online.'}</p><button type="button" className="button-dark" disabled={!!busy || !connected} onClick={() => void action('pause', { paused: !paused })}>{paused ? 'Go online' : 'Go offline'}</button></article><article><h3>Order alarm</h3><p>The alarm repeats until all new orders have been accepted. Enable it after opening the dashboard and leave laptop audio on.</p><button type="button" className="button-dark" onClick={() => void enableAlarm()}>{sound ? 'Test alarm' : 'Enable alarm'}</button></article><article><h3>Pickup & hours</h3><p>1725 Matheson Blvd Unit #3<br />Mississauga, ON L4W 1Z1<br />(647) 876-8813</p><p>Mon–Sat: 10 a.m.–1 a.m.<br />Sunday: 11 a.m.–1 a.m.<br />Toronto time · No automatic order cutoff. Use Go offline to stop new orders.</p></article><article><h3>Customer updates</h3><p>Customers can track accepted, preparing and ready statuses. Email updates and retry details are managed in Customer emails.</p><button type="button" className="kitchen-secondary" onClick={() => setView('email')}>Open customer emails</button></article></div></section>}
    </>}
    <footer className="kitchen-footer">Test dashboard · America/Toronto · Scheduled orders, customer additions and production release remain disabled. Email sending requires sender setup.</footer>
  </main></div>
}
