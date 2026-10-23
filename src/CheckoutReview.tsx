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

  return <section className="checkout-review" aria-labelledby="checkout-preview-heading">
    <button className="checkout-back" type="button" onClick={onBack}>← Back to cart</button>
    <h3 id="checkout-preview-heading">Guest checkout preview</h3>
    <p className="checkout-preview-note">Test details only. Nothing here places an order. Your contact details stay in this form and are cleared when you leave this preview.</p>
    <div className="checkout-pickup"><strong>Store pickup only</strong><span>1725 Matheson Blvd Unit #3, Mississauga</span><small>Planned ASAP estimate: 30 minutes after order acceptance. Pickup scheduling is not connected yet.</small></div>
    <form onSubmit={review}>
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
      <p className="checkout-email-note">At launch, your order reference will be emailed after payment is verified. No SMS is sent.</p>
      <button className="button-primary review-total-button" type="submit" disabled={loading}>{loading ? 'Checking menu and total…' : 'Check total with HST'}</button>
    </form>
    {failure && <p className="quote-error" role="alert">{failure} No payment was taken.</p>}
    {quote && <div className="verified-quote" role="status">
      <strong>Menu prices checked</strong>
      <dl><div><dt>Subtotal</dt><dd>{money(quote.subtotalCents)}</dd></div><div><dt>HST (13%)</dt><dd>{money(quote.taxCents)}</dd></div><div className="quote-total"><dt>Total (CAD)</dt><dd>{money(quote.totalCents)}</dd></div></dl>
      <p>This is a price estimate, not an accepted order. Prices and availability must be checked again before payment.</p>
    </div>}
    <div className="checkout-block"><strong>Payments are not enabled</strong><span>Stripe setup and payment, kitchen, and recovery tests are still required. No order is created by checking this total.</span></div>
    <button className="checkout-disabled" type="button" disabled>Payment not enabled</button>
  </section>
}
