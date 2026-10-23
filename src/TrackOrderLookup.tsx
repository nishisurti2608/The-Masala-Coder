import { useState } from 'react'
import './OrderTracker.css'
export function TrackOrderLookup() {
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch('/api/test/track-order', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({orderNumber:form.get('orderNumber'),email:form.get('email')}), cache:'no-store' })
      const data = await response.json()
      if (!response.ok || !/^[a-f0-9]{64}$/.test(data.token ?? '')) throw new Error(data.error ?? 'Could not find that order. Check the order number and checkout email.')
      window.location.hash = `#payment/${data.token}`
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Tracking is unavailable. Please call the restaurant.') }
    finally { setBusy(false) }
  }
  return <section className="tracking-lookup"><p className="eyebrow">TMC · PICKUP TRACKING</p><h1>Track your order</h1><p>Enter your order number and the email you used at checkout. This site currently accepts test orders only.</p><form onSubmit={event=>void submit(event)}><label>Order number<input name="orderNumber" required maxLength={40} autoComplete="off" placeholder="TEST-XXXXXXXX" /></label><label>Checkout email<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>{error && <p className="quote-error" role="alert">{error}</p>}<button type="submit" className="button-primary" disabled={busy}>{busy?'Finding your order…':'Track order'}</button></form><p>Need help? Call <a href="tel:+16478768813">(647) 876-8813</a>.</p></section>
}
