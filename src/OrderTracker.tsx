import { trackingStage } from './orderTracking'
import type { OrderStatus } from './orderTracking'
import './OrderTracker.css'
const steps = [
  { title: 'Order accepted', text: 'Payment verified. Your order is with the kitchen.', icon: '✓' },
  { title: 'Preparing order', text: 'Our kitchen is preparing your food.', icon: '♨' },
  { title: 'Ready for pickup', text: 'Your order is ready. Come and collect it.', icon: '▣' },
]
export function OrderTracker({ status, error, lastUpdated }: { status: OrderStatus | null; error: string; lastUpdated: string | null }) {
  const stage = trackingStage(status)
  return <section className="order-tracker content-width" aria-labelledby="tracker-title"><div className="tracking-card"><div className="tracking-topline"><span className="tracking-test">SANDBOX · NO REAL PAYMENT</span><span className={error ? 'tracking-offline' : 'tracking-live'}>{error ? 'Connection interrupted' : lastUpdated ? '● Live order updates' : 'Connecting…'}</span></div><p className="eyebrow">FRESH FOOD. PICKUP MADE SIMPLE.</p><h1 id="tracker-title">{stage === 3 ? 'Thanks for picking up!' : stage === 2 ? 'Your order is ready!' : stage === 1 ? 'Good food is on the way.' : stage === 0 ? 'We’ve got your order.' : 'Checking your payment'}</h1><p className="tracking-intro">{stage === 3 ? 'Your test order has been marked picked up.' : stage >= 0 ? 'Follow your pickup order from our kitchen to your hands.' : 'We’re waiting for the server to verify and save your payment. Please don’t pay again.'}</p>
    {error && <p className="quote-error" role="alert">{error} {status ? 'Showing the last confirmed update. We’ll keep trying to reconnect.' : 'We’ll keep trying. This page is not proof of payment.'}</p>}
    {stage >= 0 && <div className="tracking-order-heading"><div><span>YOUR ORDER</span><strong>{status?.order_number}</strong></div><div><span>{stage >= 2 ? 'PICKUP' : 'ESTIMATED PICKUP'}</span><strong>{stage === 3 ? 'Collected' : stage === 2 ? 'Ready now' : status?.requested_ready_at ? new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',hour:'numeric',minute:'2-digit'}).format(new Date(status.requested_ready_at)) : 'Checking with kitchen'}</strong></div></div>}
    {stage >= 0 && stage < 2 && status?.ready_time_updated_at && <p className="tracking-time-update" role="status">The kitchen updated your pickup estimate. Please use the time shown above.</p>}
    <ol className="tracking-steps" aria-label="Pickup order progress">{steps.map((step,index) => <li key={step.title} className={stage > index ? 'is-complete' : stage === index ? 'is-current' : 'is-waiting'} aria-current={stage === index ? 'step' : undefined}><span className="tracking-step-icon" aria-hidden="true">{stage > index ? '✓' : step.icon}</span><h2>{step.title}</h2><p>{step.text}</p><small>{stage > index ? 'Complete' : stage === index ? 'Current stage' : 'Not started'}</small></li>)}</ol>
    <p className="tracking-updated" role="status" aria-live="polite">{lastUpdated ? `Last checked ${new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',hour:'numeric',minute:'2-digit',second:'2-digit'}).format(new Date(lastUpdated))} · Toronto time · updates every 5 seconds` : 'No confirmed status update yet.'}</p>
    <div className="tracking-pickup"><div><h2>Pick up at TMC</h2><p>1725 Matheson Blvd Unit #3<br />Mississauga, ON L4W 1Z1</p></div><div><h2>Need help with your order?</h2><p>Call <a href="tel:+16478768813">(647) 876-8813</a><br />Have your order number ready.</p></div></div><a className="text-link" href="#menu">Back to the pickup menu →</a>
  </div></section>
}
