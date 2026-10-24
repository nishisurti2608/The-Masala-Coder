# Manual pickup time and kitchen availability

Status: owner-requested implementation extension to the approved MVP baseline. The owner explicitly requested manual busy-time control and confirmed that it applies to waiting/preparing paid orders and new orders. The approved SRS is retained unchanged; automatic workload-based preparation estimates remain deferred (FR-035). This manual override extends the fixed initial ASAP estimate in FR-031 and uses existing FR-014 pause/resume behavior. Payment safety and tracking remain FR-021/022/043/044, NFR-003/006/007 and AC-002/005/007/008.

- Default preparation estimate stays 30 minutes until staff changes it.
- The dashboard accepts 15–120 minutes in five-minute steps, with an explicit Update pickup time button.
- Saving sets all paid ASAP orders in New or Preparing to the chosen number of minutes from the saved change time. New paid orders use the configured duration after server payment verification. No automatic workload calculation.
- Ready, Picked up, unpaid, refunded and scheduled orders are excluded from the active-order update. Scheduling remains disabled in this sandbox.
- Customer trackers refresh every five seconds and show the saved pickup estimate plus a notice when staff changed it. Storefront availability and checkout show server timing/availability; the storefront checks every ten seconds. This change does not introduce a new time-change email event.
- ETA changes are recorded in order history with the old/new pickup time and the shared admin actor. An atomic setting/order/audit transaction fails together. A request receipt makes retries return the original result without repeatedly moving the time.
- Timing-setting writes serialize with first payment confirmation so a payment arriving during a time change cannot bypass both the new default and the active-order update. Verified-payment retries cannot reset the order estimate or status.
- Go offline persists the ordering pause and blocks new checkout server-side across the storefront. Heartbeats and page reloads do not restore online ordering. Go online clears the pause; opening hours, connection, pricing, persistence and sandbox/payment checks still apply.
- Going offline does not cancel/refund paid orders or invalidate an already-open Stripe session. A verified payment already in progress is retained and creates its paid ticket, even if staff went offline meanwhile. Existing paid orders can still be prepared and tracked.

Local sandbox only. No delivery service, paid infrastructure, public deployment or live payments were enabled. This slice uses existing Atlas collections and requires no data migration.

Validation: lint, build, 45 unit/behavior tests and real Atlas integration tests pass. Tests cover authenticated/CSRF-protected changes, invalid/corrupt times, rollback of settings/ETA/audit writes, concurrent duplicate requests, same-ID mismatches, server tracking updates, unchanged amounts, New/Preparing inclusion, Ready/Picked-up exclusion, persistent pause, offline checkout rejection, verified in-flight payment recovery, new default timing, and Toronto midnight/DST elapsed-time arithmetic. Browser confirmed the controls and offline/online operation; the original online state was restored and existing owner order times were not changed.

## Per-order control (owner clarification)

Owner requested editing each new order according to kitchen availability. Each New or Preparing paid ASAP ticket now has its own Ready in (minutes) field and Update this order button. This manual action changes only that order's estimate to the chosen duration from the saved edit time, and updates its customer tracker. It leaves other tickets, order/payment status, charges and the new-order default unchanged. It works independently of order acceptance; choosing a time does not silence the acceptance alarm or accept an order.

The kitchen-wide update remains available under Kitchen settings, explicitly labelled Update all waiting orders. It retains the previously confirmed bulk behavior, including changing existing per-order estimates if staff deliberately uses it. It is no longer presented above individual tickets in Overview/Live orders.

Individual edits require an authenticated same-origin request and the previously shown ready time. A concurrent bulk/individual change is rejected as stale; an order reaching Ready/Picked up also prevents an edit. ETA/audit writes are atomic. Retrying the same request returns its saved result instead of extending the order again; uncertain browser submissions retain the request identity. The history records each old/new estimate. No new ETA-change email event was added.

## Customer-facing closed kitchen

Owner explicitly requested that an offline kitchen show “Kitchen is closed” and prevent website ordering. The storefront now displays a prominent closed notice, keeps menu browsing/tracking available, and disables featured/quick-add/menu add buttons, cart quantity increases, review and payment while closed. Closed status covers the persisted pause, expired kitchen connection and ordering hours. All storefront/cart/checkout controls use one validated readiness poll (every five seconds); unknown/unavailable or malformed readiness also keeps ordering disabled. The cart is retained on the current page. Server-side offline checkout returns “Kitchen is closed” before any new pending order or Stripe session is created. Previously opened payment sessions and paid order tracking retain the recovery behavior described above.
