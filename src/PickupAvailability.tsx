import {pickupAvailabilityText} from './pickupOrderingState'
import type {PickupReadiness} from './pickupOrderingState'

export function PickupAvailability({status}:{status:PickupReadiness|null}) {
  return <span className="pickup-estimate" role="status"><span />{pickupAvailabilityText(status)}</span>
}
export function KitchenClosedNotice() {
  return <section className="kitchen-closed-notice content-width" role="status" aria-labelledby="kitchen-closed-title"><div><h2 id="kitchen-closed-title">Kitchen is closed</h2><p>We’re not accepting pickup orders right now. You can still browse our menu. Please check back when the kitchen reopens.</p></div><a href="#track">Already paid? Track your order →</a></section>
}
