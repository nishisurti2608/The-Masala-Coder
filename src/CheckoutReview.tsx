import { useEffect, useRef, useState } from 'react'
import { validateContact } from './checkoutContact'
import type { ContactDetails, ContactErrors } from './checkoutContact'
import type { PreviewCart } from './previewCart'
import './CheckoutReview.css'

type Quote = { currency: 'CAD'; subtotalCents: number; taxCents: number; totalCents: number; taxRatePercent: 13; checkoutEnabled: false }
function isQuote(value: unknown): value is Quote {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  return q.currency === 'CAD' && q.checkoutEnabled === false && q.taxRatePercent === 13 &&
    [q.subtotalCents, q.taxCents, q.totalCents].every(n => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0) &&
    q.totalCents === (q.subtotalCents as number) + (q.taxCents as number)
}
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`

export function CheckoutReview({ cart, onBack }: { cart: PreviewCart; onBack: () => void }) {
  const [errors, setErrors] = useState<ContactErrors>({})
  const [quote, setQuote] = useState<Quote | null>(null)
  const [failure, setFailure] = useState('')
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const checkoutToken = useRef<string | null>(null)
  const [readiness, setReadiness] = useState<{ stripeConfigured: boolean; kitchenConnected: boolean; orderingPaused: boolean; acceptingAsap: boolean } | null>(null)
  const testReady = !!readiness?.stripeConfigured && readiness.kitchenConnected && !readiness.orderingPaused && readiness.acceptingAsap
  useEffect(() => {
    let active = true
    const check = async () => {
      try {
        const result = await fetch('/api/test/readiness', { cache: 'no-store', signal: AbortSignal.timeout(10000) })
        const data = await result.json()
        if (active) setReadiness(result.ok && data.testMode === true ? data : null)
      } catch { if (active) setReadiness(null) }
    }
    void check()
    const timer = setInterval(() => { void check() }, 10000)
    return () => { active = false; clearInterval(timer) }
  }, [])
  useEffect(() => () => {
    request.current?.abort()
    request.current = null
  }, [])

  const review = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const details: ContactDetails = { name: String(fields.get('name') ?? ''), mobile: String(fields.get('mobile') ?? ''), email: String(fields.get('email') ?? '') }
    const invalid = validateContact(details)
    setErrors(invalid)
    setQuote(null)
    setFailure('')
    if (Object.keys(invalid).length) return
    setLoading(true)
    const controller = new AbortController()
    request.current?.abort()
    request.current = controller
    const timeout = setTimeout(() => controller.abort(), 10000)
    try {
      // Only item IDs and quantities leave the browser in this development step.
      const response = await fetch('/api/cart/quote', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', signal: controller.signal,
        body: JSON.stringify({ items: Object.entries(cart).map(([id, quantity]) => ({ id, quantity })) }),
      })
      const result: unknown = await response.json()
      if (!response.ok) {
        const message = result && typeof result === 'object' && 'error' in result && typeof result.error === 'string' ? result.error : 'We cannot verify this cart right now.'
        throw new Error(message)
      }
      if (!isQuote(result)) throw new Error('We could not verify the total. Please try again later.')
      setQuote(result)
    } catch (error) {
      if (request.current === controller) setFailure(error instanceof Error && error.name !== 'AbortError' ? error.message : 'The cart check could not finish. Please try again.')
    } finally {
      clearTimeout(timeout)
      if (request.current === controller) setLoading(false)
    }
  }

  const payTest = async () => {
    if (!testReady || !quote || !form.current || !form.current.reportValidity()) return
    const fields = new FormData(form.current)
    const contact: ContactDetails = { name: String(fields.get('name') ?? ''), mobile: String(fields.get('mobile') ?? ''), email: String(fields.get('email') ?? '') }
    const invalid = validateContact(contact)
    setErrors(invalid)
    if (Object.keys(invalid).length) return
    checkoutToken.current ??= [...crypto.getRandomValues(new Uint8Array(32))].map(n => n.toString(16).padStart(2, '0')).join('')
    setLoading(true); setFailure('')
    const controller = new AbortController()
    request.current?.abort(); request.current = controller
    const timeout = setTimeout(() => controller.abort(), 20000)
    try {
      const response = await fetch('/api/test/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', signal: controller.signal,
        body: JSON.stringify({ token: checkoutToken.current, contact, pickupType: 'asap', items: Object.entries(cart).map(([id, quantity]) => ({ id, quantity })) }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Test checkout is unavailable.')
      if (result.testMode !== true || typeof result.url !== 'string' || new URL(result.url).origin !== 'https://checkout.stripe.com') throw new Error('Invalid test payment destination.')
      if (request.current === controller) window.location.assign(result.url)
    } catch (error) { if (request.current === controller) setFailure(error instanceof Error && error.name !== 'AbortError' ? error.message : 'Test checkout could not finish. Retry from this screen.') }
    finally { clearTimeout(timeout); if (request.current === controller) setLoading(false) }
  }

  return <section className="checkout-review" aria-labelledby="checkout-preview-heading">
    <button className="checkout-back" type="button" onClick={onBack}>← Back to cart</button>
    <h3 id="checkout-preview-heading">Guest checkout preview</h3>
    <p className="checkout-preview-note">Use made-up test details only. Checking the total keeps your contact details in this form. Starting a sandbox payment saves a pending test checkout locally; only a verified test payment creates a kitchen ticket.</p>
    <div className="checkout-pickup"><strong>Store pickup only</strong><span>1725 Matheson Blvd Unit #3, Mississauga</span><small>Planned ASAP estimate: 30 minutes after order acceptance. Pickup scheduling is not connected yet.</small></div>
    <form ref={form} onSubmit={review}>
      <fieldset disabled={loading}>
        <legend className="sr-only">Guest contact details</legend>
        {([
          ['name', 'Your name', 'text', 'name', 100],
          ['mobile', 'Mobile number', 'tel', 'tel', 40],
          ['email', 'Email address', 'email', 'email', 254],
        ] as const).map(([field, label, type, autoComplete, maxLength]) => <label className="checkout-field" key={field}>
          <span>{label} <span aria-hidden="true">*</span></span>
          <input name={field} type={type} autoComplete={autoComplete} autoFocus={field === 'name'} maxLength={maxLength} required aria-invalid={!!errors[field]} aria-describedby={errors[field] ? `checkout-error-${field}` : undefined} />
          {errors[field] && <small className="field-error" id={`checkout-error-${field}`}>{errors[field]}</small>}
        </label>)}
      </fieldset>
      <p className="checkout-email-note">After your sandbox payment, you return directly to your live order tracker—no order number or email re-entry needed. It updates after the server verifies payment and as the kitchen prepares your order. Test email updates go only to the configured test inbox. No SMS is sent.</p>
      <button className="button-primary review-total-button" type="submit" disabled={loading}>{loading ? 'Checking menu and total…' : 'Check total with HST'}</button>
    </form>
    {failure && <p className="quote-error" role="alert">{failure}</p>}
    {quote && <div className="verified-quote" role="status">
      <strong>Menu prices checked</strong>
      <dl><div><dt>Subtotal</dt><dd>{money(quote.subtotalCents)}</dd></div><div><dt>HST (13%)</dt><dd>{money(quote.taxCents)}</dd></div><div className="quote-total"><dt>Total (CAD)</dt><dd>{money(quote.totalCents)}</dd></div></dl>
      <p>This is a price estimate, not an accepted order. Prices and availability must be checked again before payment.</p>
    </div>}
    <div className="checkout-block"><strong>Stripe sandbox only</strong><span>{!readiness?.stripeConfigured ? 'Finish local Stripe key and webhook listener setup.' : !readiness.kitchenConnected ? 'Open and sign in to the kitchen dashboard in another tab.' : readiness.orderingPaused ? 'Test checkout is paused in the kitchen dashboard.' : !readiness.acceptingAsap ? 'Test checkout is outside restaurant ordering hours.' : 'Test setup is ready. Use a Stripe test card; no real money is charged.'}</span><a href="/#kitchen" target="_blank" rel="noreferrer">Open kitchen dashboard ↗</a></div>
    <button className="button-primary review-total-button" style={{ marginTop: 12 }} type="button" disabled={!testReady || !quote || loading} onClick={() => void payTest()}>{loading ? 'Working…' : testReady ? 'Pay with Stripe (test)' : 'Test payment not ready'}</button>
  </section>
}
