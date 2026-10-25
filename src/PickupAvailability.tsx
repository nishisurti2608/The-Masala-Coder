import {kitchenClosed,pickupAvailabilityText} from './pickupOrderingState'
import type {PickupReadiness} from './pickupOrderingState'

export function PickupAvailability({status}:{status:PickupReadiness|null}) {
  return <span className="pickup-estimate" role="status"><span />{pickupAvailabilityText(status)}</span>
}
export function PickupOrderingNotice({status}:{status:PickupReadiness|null}) {
  const closed=kitchenClosed(status)
  return <section className="kitchen-closed-notice content-width" role="status" aria-labelledby="pickup-ordering-notice-title"><div><h2 id="pickup-ordering-notice-title">{closed ? 'Kitchen is closed' : 'Pickup ordering temporarily unavailable'}</h2><p>{closed ? 'We’re not accepting pickup orders right now. You can still browse our menu. Please check back when the kitchen reopens.' : 'We can’t confirm pickup availability right now. We’ll check again automatically. Your cart stays on this page; please try again shortly.'}</p></div><a href="#track">Already paid? Track your order →</a></section>
}
