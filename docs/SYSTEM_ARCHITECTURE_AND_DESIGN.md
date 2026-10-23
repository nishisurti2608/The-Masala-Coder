# TMC Pickup Ordering Website

> Storage decision update: the owner selected MongoDB Atlas Free on October 22, 2026. The app has since completed a verified Atlas sandbox cutover. D1-specific material below describes the earlier design/source. See [current migration decision and evidence](MONGODB_MIGRATION.md); this note does not approve other draft decisions or a public release.
## System Architecture and Design Draft

**SDLC phase:** System and interaction design  
**Version:** 0.1 draft  
**Status:** For owner review; implementation has not started  
**Prepared:** October 22, 2026  
**Requirements baseline:** TMC SRS v1.0  
**Technology decision:** Cloudflare Workers Free + D1 Free approved for the MVP starting tier

## 1. Purpose and design boundaries

This document translates the approved MVP requirements and technology decision into a design that can be reviewed before implementation. It covers the major components, customer and kitchen workflows, payment/order states, core data, API boundaries, access controls, failure behavior, and design decisions that remain open.

The MVP is one restaurant, pickup only, one shared kitchen/admin laptop, one shared admin account, Stripe payment before kitchen acceptance, and no added hardware. It has no delivery integration, kitchen printer, customer account system, or revenue analytics. Free-tier quotas are strict; exceeding a limit may pause ordering and must never silently accept an unrecorded paid order.

## 2. Architecture overview

```mermaid
flowchart LR
  Customer["Customer browser"] --> Site["React + Vite site"]
  Kitchen["Kitchen laptop browser"] --> Site
  Site --> API["Cloudflare Worker API"]
  API --> DB[("Cloudflare D1")]
  API <--> Stripe["Stripe Checkout + webhooks"]
  API --> Email["Transactional email provider"]
```

The site and API are deployed together on Cloudflare. The browser never decides authoritative prices or payment success. The Worker validates the cart against current database prices, creates the hosted Stripe Checkout session, receives Stripe webhook events, and owns all confirmed-order state changes. D1 is the system of record for menus, settings, pending checkout, paid orders, and status changes.

### Component responsibilities

| Component | Responsibilities | Must not do |
|---|---|---|
| Customer web app | Show menu, cart, pickup choice, checkout, order reference, and add-to-order flow | Store payment card data or decide that an order is paid |
| Kitchen/admin web app | Sign in, see/manage paid orders, edit availability/settings, pause/resume ordering, sound alerts | Show aggregate sales or accept an unpaid order |
| Worker API | Validate inputs and prices, authorize access, coordinate D1, Stripe, and email, rate-limit sensitive actions | Trust client-submitted totals or treat a redirect back from Stripe as payment proof |
| D1 | Store menu/settings, order/payment state, event IDs, audit-relevant changes | Store raw card details or admin passwords in plaintext |
| Stripe Checkout | Collect payment details and process payment | Create the kitchen ticket directly |
| Email provider | Send order reference/receipt and backup alert | Become the only record of an order |

## 3. Customer and kitchen workflows

### Customer checkout

1. Customer views current menu, item availability, prices, promotion terms, and pickup-only notice.
2. Customer chooses ASAP or Schedule for later today. For scheduled pickup, the selector shows only valid 30-minute ready windows.
3. Customer supplies name, mobile number, and email; no account is required.
4. Worker checks business hours, order cutoff, item availability, modifiers, promotion validity, and server-side price. It creates a pending checkout/order record and then a Stripe Checkout session.
5. Customer completes payment on Stripe-hosted checkout.
6. Stripe webhook is signature-verified; on confirmed successful payment, Worker atomically marks the order paid once. Only a paid order is eligible for the kitchen queue.
7. Customer sees confirmation and receives the order number by email. Redirect success alone is not confirmation; the page polls the API for the webhook-confirmed state.

### Kitchen order timing

- ASAP order: after payment confirmation, show on the kitchen laptop and play a sound; initial ready estimate is 30 minutes from successful order acceptance.
- Scheduled order: the customer selects a 30-minute ready window. The order is stored as scheduled and is not shown as a current kitchen ticket until the beginning of the selected window. It should be ready by the end of that window.
- An order submitted at the default 12:30 a.m. cutoff may have a 1:00–1:30 a.m. scheduled ready window only if the owner-approved time rules permit it; the existing SRS specifically allows a 12:30 a.m. order to show 1:05 a.m. for ASAP. Exact final-day window availability must be verified in detailed timing rules.
- Kitchen statuses: New -> Preparing -> Ready -> Picked up. Status changes are stored server-side and reflected on dashboard refresh/reconnect.

### Customer order additions

1. Customer enters the emailed order number and checkout email.
2. Worker checks both values and returns only the order/addition information needed for the customer to proceed.
3. Customer may add a new item or extra; remove/decrease operations are rejected. Existing selections remain unchanged.
4. Worker reprices the addition from the current menu and creates a separate Stripe Checkout session linked to the original order.
5. On verified payment, Worker appends the addition to the order and kitchen ticket, records its payment, updates the customer-facing ready-time display under the agreed timing rule, and plays the kitchen sound.
6. If additional payment fails or is abandoned, the original paid order remains unchanged.

## 4. Payment and order state model

```mermaid
stateDiagram-v2
  [*] --> PendingPayment: checkout created
  PendingPayment --> Paid: verified Stripe success
  PendingPayment --> PaymentFailed: failed or expired
  Paid --> Preparing: staff starts
  Preparing --> Ready: staff marks ready
  Ready --> PickedUp: staff completes pickup
  Paid --> RefundPending: staff approves cancellation
  RefundPending --> PartiallyRefunded: refund confirmed
```

Rules:

- A kitchen-visible ticket requires a `Paid` order and an available kitchen dashboard heartbeat.
- A Stripe event is processed idempotently using its event ID. Repeated delivery cannot create a second order or addition.
- A delayed/failed webhook does not get inferred as payment success from a browser redirect. Reconcile using Stripe's payment state.
- Each customer addition is its own pending payment record and is applied only after verified payment.
- Staff cancellation/refund is owner-mediated. The stated policy is 80% refund / 20% retained, pending customer-facing policy review. The MVP does not automatically cancel or refund from the customer site.
- Refund result and payment reference are recorded against the order. Refund workflow and policy wording must be reviewed before live use.

## 5. Data model (logical)

| Entity | Important fields | Purpose |
|---|---|---|
| `menu_category` | id, name, display_order, active | Organize menu items |
| `menu_item` | id, category_id, name, description, base_price_cents, active, out_of_stock | Authoritative item/availability data |
| `modifier_group` | id, name, required/min/max selection rules | Define choices such as extras |
| `modifier_option` | id, group_id, name, price_delta_cents, active | Price add-ons such as cheese |
| `combo_definition` | id, name, price_cents or pricing rule, active | Support combos and included selections |
| `promotion` | id, name, start_at, end_at, rule, active | Time-bounded promotional pricing |
| `restaurant_settings` | timezone, weekly hours, order_cutoff, default_prep_minutes, ordering_paused, location/contact | Configurable operational values |
| `admin_credential` | username, password_hash, updated_at | Single shared admin login; password hash only |
| `order` | opaque id, human order_number, customer_name, phone, email, pickup_type, selected_window_start/end, state, totals_cents, created_at | Durable order and customer contact details |
| `order_line` | id, order_id, item snapshot, options snapshot, qty, unit/line totals cents | Immutable priced snapshot of ordered food |
| `payment_attempt` | id, order_id, purpose, Stripe session/payment intent IDs, amount_cents, state | Link initial/additional payment attempts to order |
| `stripe_event` | event_id, event_type, processed_at | Prevent duplicate webhook processing |
| `order_status_event` | id, order_id, previous_state, new_state, changed_at, actor | Order history and operational troubleshooting |
| `dashboard_heartbeat` | dashboard_id, last_seen_at, connection_state | Gate checkout when the kitchen laptop is not connected |

Money values are stored as integer cents. Each order line records a snapshot of name, selected options, and prices at purchase time so later menu changes do not rewrite old tickets. Customer phone/email and order records are sensitive; retention/deletion periods are an open privacy decision before launch.

## 6. API contracts (initial outline)

The final request/response schemas are to be written before implementation. All endpoints use HTTPS. Server-side input validation and authorization apply to every mutation.

| Method and route | Caller | Purpose and key rule |
|---|---|---|
| `GET /api/menu` | Public | Return active menu, modifiers, combos, promotions, and availability; never trust it as checkout price authority |
| `GET /api/order-status/{publicRef}` | Customer browser | Return minimal payment/confirmation status for checkout polling; reference must be unguessable or separately protected |
| `POST /api/checkout` | Public | Validate cart/contact/pickup window, persist pending order, create Stripe Checkout session; reject when paused, laptop heartbeat stale, closed, or quota/service failure |
| `POST /api/stripe/webhook` | Stripe | Verify signature, process supported events once, confirm payment and create kitchen-eligible order |
| `POST /api/order-access` | Customer browser | Verify order number plus checkout email and establish short-lived order-access token/session |
| `POST /api/orders/{id}/additions/checkout` | Customer with order access | Validate add-only operations and create separate payment attempt |
| `GET /api/kitchen/orders` | Admin session | Return due/current paid orders and updates; exclude unpaid records and aggregate revenue |
| `PATCH /api/kitchen/orders/{id}` | Admin session | Change permitted status; validate state transitions |
| `PUT /api/kitchen/heartbeat` | Admin session | Refresh dashboard presence; only one active shared dashboard expected in MVP |
| `PATCH /api/admin/menu/{id}` | Admin session | Mark item out of stock or restore it |
| `PATCH /api/admin/settings` | Admin session | Pause/resume ordering and update owner-editable operating settings |

Admin and customer-access sessions must use secure, HTTP-only cookies, short expiry, CSRF protection where applicable, and rate limits on login and order lookup. Customer routes must not accept a guessed database ID as sufficient authorization.

## 7. Security and privacy design

- Use Stripe-hosted Checkout; TMC stores Stripe identifiers and payment status, never primary account numbers or CVC.
- Keep Stripe secret keys, webhook signing secret, email credentials, and admin password hash in Cloudflare secrets, never in source control or browser code.
- Admin sign-in uses a strong password stored as a one-way hash; login attempts are rate-limited. A single shared account is an accepted MVP trade-off; keep laptop access restricted.
- Customer order lookup requires the order number and checkout email, is rate-limited, and returns minimum required data. Prefer a short-lived secure session after lookup rather than repeatedly exposing personal details.
- Validate quantity, option selection, promo eligibility, taxes/fees, and all totals server-side. Use integer cents and reject invalid or stale menu items.
- Verify Stripe webhook signatures against the raw request body; use unique event IDs and transactional/idempotent state changes.
- Avoid logging full email, phone, order-access tokens, payment secrets, or card data. Log event IDs, order internal IDs, error codes, and timestamps for troubleshooting.
- Configure minimum necessary access to D1 and secrets. Separate test and production Stripe keys, databases, and settings.
- Define data retention, privacy notice, consent/marketing behavior, and breach/contact process before launch.

## 8. Free-tier failure and recovery behavior

| Failure | Expected behavior |
|---|---|
| Worker/D1 unavailable before checkout | Do not create Stripe session; show that online ordering is temporarily paused |
| Kitchen laptop heartbeat stale | Reject new checkout before payment; keep public menu visible with ordering paused |
| Customer pays but webhook is delayed | Show payment processing, not order confirmed; reconcile with Stripe and process webhook retry idempotently |
| Payment succeeds but D1 write fails | Do not show a kitchen ticket or final confirmation; issue an operational alert if possible; reconcile against Stripe and either safely persist or refund under owner procedure |
| Laptop disconnects after order persisted | Keep paid order in D1; email backup alert; show and sound-alert when dashboard reconnects |
| Email provider unavailable | Order remains durable and visible on dashboard; retry email safely; do not duplicate orders |
| Free quota exhausted | No automatic upgrade; fail closed and show ordering paused until quota resets or owner approves a paid tier |
| D1 data error | Stop checkout/mutations that cannot be safely committed; use documented restore/reconciliation procedure |

Before launch, demonstrate: checkout blocked during API/DB failure, payment success with webhook retry, laptop disconnect/reconnect, email outage, duplicate webhook, and a D1 restore in a test environment. Quota monitoring and a recovery plan must be in place; free tier cannot guarantee uninterrupted service.

## 9. Design decisions and open items

| ID | Decision or question | Current position | Needed by |
|---|---|---|---|
| D-001 | Hosting/runtime/database | Cloudflare Workers Free + D1 Free approved as MVP starting tier | Confirmed |
| D-002 | Payment collection | Stripe-hosted Checkout; TMC never stores card data | API/payment design |
| D-003 | Customer order lookup | Order number + checkout email; short-lived secure session recommended | Detailed API design |
| D-004 | Scheduled pickup timing | Selected 30-minute ready window; kitchen ticket appears at window start | Timing rules/UAT |
| D-005 | Admin credential | One shared admin account | Confirm strong credential setup and recovery method before launch |
| D-006 | Dashboard presence threshold | Proposed heartbeat every 30 seconds; considered stale after 90 seconds | Owner review and test |
| D-007 | Email provider and alert inbox | Unselected | Before integration |
| D-008 | Domain | Use Cloudflare provider hostname during initial testing; custom domain optional and owner-cost-approved | Before public launch |
| D-009 | Taxes and any service fees | Owner confirmed 13% Ontario HST added to all listed menu prices during ordering implementation; no service fee is introduced | Confirmed tax direction; final launch review remains |
| D-010 | Menu administration | SRS confirms out-of-stock/restore and pause/resume; add/edit product workflow needs definition | Before admin UI approval |
| D-011 | Addition ready-time adjustment | Customer addition must update ready-time display; exact calculation rule is open | Before additions implementation |
| D-012 | Customer data retention/deletion | Open | Before launch |

## 10. Design review gate

Before implementation begins, review and approve:

1. The component architecture and failure behavior, especially fail-closed payment handling.
2. The scheduled pickup interpretation and cutoff/window boundary rules.
3. The shared admin login and customer order-access method.
4. The customer-addition payment and ready-time update rule.
5. Menu and promotion administration scope.

After design approval, the next SDLC step is delivery and quality planning: prioritized backlog, test strategy, test environment, acceptance/UAT plan, and deployment/rollback approach. Only after that gate should the application scaffold and feature implementation begin.

## 11. References

- TMC Software Requirements Specification v1.0 (owner-approved baseline).
- TMC Solution Analysis and Technology Options v1.1 (Cloudflare Workers Free + D1 Free recommendation).
- [Cloudflare Workers pricing and limits](https://developers.cloudflare.com/workers/platform/pricing/)
- [Cloudflare D1 pricing and limits](https://developers.cloudflare.com/d1/platform/pricing/)
- [Cloudflare D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
- [Stripe Checkout](https://docs.stripe.com/checkout)
- [Stripe webhooks](https://docs.stripe.com/webhooks)
