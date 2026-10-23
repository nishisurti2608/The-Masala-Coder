# TMC Pickup Ordering Website

> Storage decision update: the owner selected MongoDB Atlas Free on October 22, 2026. The app has since completed a verified Atlas sandbox cutover. D1-specific material below describes the earlier design/source. See [current migration decision and evidence](MONGODB_MIGRATION.md); this note does not approve other draft decisions or a public release.
## Solution Analysis and Technology Options

**SDLC phase:** Solution analysis  
**Version:** 1.1 proposal  
**Status:** Revised for free-tier preference; stack awaits owner approval  
**Prepared:** October 22, 2026  
**Basis:** Owner-approved SRS v1.0

## 1. Purpose

Compare practical ways to build TMC’s pickup-ordering website, payment workflow, shared kitchen dashboard, and admin controls. The owner wants to start on free service tiers, keep the first release simple, and avoid added hardware. The key constraint is that a successful payment must be recorded before an order reaches the kitchen.

This document is a recommendation, not a purchase, account setup, or launch approval. Prices and limits were checked on October 22, 2026. A $0 hosting tier does not remove Stripe processing fees, a possible domain cost, or possible email costs.

## 2. Solution needs

- One customer-facing pickup-only ordering site and one shared kitchen/admin dashboard on the existing laptop.
- Guest checkout, Stripe payment, and kitchen order creation only after verified payment.
- Menu, combos, add-ons, promotions, item availability, and a pause-orders control.
- ASAP and same-day scheduled pickup, email order references, and customer additions.
- Server-side paid-order storage, sound alerts, and a backup email when the kitchen laptop loses connection.
- One shared admin credential, no added hardware, and no income analytics.

## 3. Free-tier options

| Option | Free-tier fit | Main concern for this project |
|---|---|---|
| A. Cloudflare Workers Free + D1 Free | $0 hosting/database baseline using a React + Vite site, API Worker, static assets, and D1 database. Static asset requests are free; Workers Free has 100,000 requests/day. | Hard daily request and database quotas, short CPU allowance, and only 7 days of D1 Time Travel recovery. If a quota is reached, order processing can fail until it resets or the service is upgraded. Requires Cloudflare-specific implementation and testing. |
| B. Supabase Free + a free frontend tier | $0 initially for a small pilot; relational Postgres and managed services. | Supabase may pause projects after one week of inactivity and Free does not include automatic backups. Frontend free-tier business-use terms must be checked before use. This is a weaker fit for an ordering service that should remain ready to take orders. |
| C. Render Free | $0 for initial experiments. | Free web services spin down when idle; free PostgreSQL databases have limited lifetime/availability. This makes it a poor production fit for time-sensitive paid orders. |

Cloudflare is the recommended free-tier candidate because it keeps the site, server API, and database in one platform and its static asset delivery is free. The documented free quotas are generous for a low-volume, single-location MVP, but they are not a reliability guarantee. It should first be treated as a monitored pilot with an explicit failure mode and a tested paid-order recovery process.

## 4. Free-tier costs and limits

| Item | Free-tier allowance or expected cost | TMC impact |
|---|---|---|
| Cloudflare Workers Free | 100,000 requests/day; 10 ms CPU time per invocation; 50 subrequests per invocation | Normal MVP traffic should be far below the request ceiling, but inefficient requests or unusually high traffic could hit a hard limit. |
| Cloudflare D1 Free | 5 million rows read/day, 100,000 rows written/day, 500 MB maximum database size, and 5 GB total account storage | Ample for early menu and order volumes. Design queries carefully and monitor usage. |
| D1 recovery | Time Travel is included, with up to 7 days of restore history on Free | Recovery is possible for recent mistakes, but it is a shorter window than the Paid tier. Periodic independent exports should be designed and tested during detailed design if feasible on the $0 plan. |
| Hosting and database baseline | $0/month while within the free plans and limits | No platform fee; no promise of unlimited capacity. No automatic upgrade should be configured. |
| Stripe | Fees still apply on each successful payment; Stripe Canada currently lists 2.9% + CA$0.30 for a domestic online card payment | Hosting being free does not make card processing free. Other payment methods can have different fees and confirmation behavior. |
| Domain | Potential annual purchase/renewal cost | A provider hostname can be used for initial testing. A custom branded domain can be added if already owned or when its price is approved. |
| Transactional email | Provider-dependent; may have free limits or cost | Must support customer receipts and an owner alert. Verify sender/domain and limits before production. |

Cloudflare documents these as Free plan limits. The limits are enforced; a free-tier quota can interrupt service rather than automatically moving TMC onto a billable tier. D1 Free has a 500 MB per-database size limit and 7 days of Time Travel recovery. Any move to a paid plan must be an explicit owner decision.

## 5. Recommendation

**Recommended for owner consideration: Option A, Cloudflare Workers Free + D1 Free, for the MVP pilot.** Build a React + Vite application with a Cloudflare Worker API and D1. Use static assets hosted alongside the Worker. This provides a $0 hosting/database starting point and fits the current single-laptop, single-location scale.

The free tier has strict limits and is not a promise of uninterrupted service. The checkout flow must fail closed: if the API or database cannot safely create and retain a pending order, do not start Stripe checkout. The backend should store a pending order before sending the customer to payment; after payment, the Stripe webhook should confirm it exactly once. If a paid order cannot be confirmed in the database, keep it out of the kitchen queue, alert the owner by a separate route where possible, and reconcile against Stripe before telling the customer it is accepted. Implement and test these cases before live payments.

Use Stripe test mode until the complete checkout, webhook retry, dashboard reconnect, email, and restore scenarios pass. Monitor usage. If limits or recovery needs become unsuitable, ask the owner before enabling a paid plan. Vercel Hobby is not recommended for a commercial restaurant site because its terms restrict the plan to personal, non-commercial use. Supabase Free and Render Free are also not recommended for production ordering because of their inactivity/backup or availability limits.

## 6. Proposed logical architecture

| Component | Proposed responsibility |
|---|---|
| Customer website | Menu browsing, item/customization selection, cart, checkout, order reference, and order additions |
| Admin/kitchen dashboard | Shared admin sign-in, paid-order queue, statuses, order amount, sound alerts, item availability, and pause/resume ordering |
| Backend API | Server-side price calculation, Stripe Checkout creation, webhook verification, order access/additions, and email notifications |
| D1 database | Menu/options, settings, pending checkout records, paid orders, status history, processed Stripe event IDs, and recovery state |
| Stripe | Hosted payment entry and transaction processing; TMC does not store card details |
| Transactional email provider | Customer order reference and backup paid-order alert to an owner-selected inbox |

### Paid-order flow

1. Validate prices and availability on the server and save a pending order before creating a Stripe Checkout session.
2. Customer pays through Stripe-hosted Checkout.
3. Verify the Stripe webhook and record the successful payment once using idempotent event processing.
4. Only then show the order in the kitchen dashboard, play the alert, and email the customer.
5. Customer additions use a separate payment before the kitchen ticket changes.

### Laptop and service outage flow

- The dashboard sends a periodic connection heartbeat. If it stops, block new checkouts and show a clear ordering-paused message.
- Paid orders already saved remain on the server and show on the laptop after it reconnects. A backup email should alert the owner to paid orders affected by the disconnect.
- If the payment/order service cannot safely verify and retain an order, do not begin checkout. For a payment already in progress, reconcile with Stripe before confirming the order to the customer.
- Document and test the D1 restore process before launch. A restore is an operator action; do not assume it is automatic.

## 7. Key risks and controls

| Risk | Control or follow-up |
|---|---|
| Free-tier quota is reached | Monitor Workers/D1 use; show ordering paused; fail closed; require explicit owner approval before any paid upgrade. |
| Stripe webhook retries or duplicates | Persist processed Stripe event IDs and make payment handling idempotent; test duplicate and out-of-order events. |
| Laptop disconnects after payment | Store paid orders server-side; pause new checkout when the heartbeat expires; alert by email; replay orders on reconnect. |
| Platform, network, or database outage during payment | Do not claim confirmation until payment is reconciled and the order is durably stored; provide clear customer guidance. |
| Free recovery window is too short | Use 7-day D1 Time Travel and assess an independent export/restore approach during detailed design. |
| Sound alert is blocked | Show a persistent visual new-order indicator and test sound in the actual laptop browser. |
| Email delivery fails | Verify sender/domain, test both customer receipts and backup alerts, and treat the dashboard as the main operating channel. |
| Menu/promo data is wrong | Owner-approve menu, pricing, options, promo dates, and out-of-stock behavior before enabling live checkout. |
| Shared admin credential is exposed | Use a unique strong password, keep it out of code/repository, restrict laptop access, and rotate if exposed. |

## 8. Proposed build sequence after stack approval

1. Confirm Cloudflare account ownership, use of a provider hostname or custom domain, and the owner alert inbox.
2. Create the private source repository and a React + Vite/Worker project scaffold with separate test and production settings.
3. Implement the D1 schema, single admin sign-in, menu availability, and pause/resume control.
4. Build customer ordering and kitchen dashboard using the approved Stitch design.
5. Integrate Stripe in test mode; verify checkout, webhooks, retries, customer additions, and cancellation handling.
6. Implement connection heartbeat, checkout pause, recovery/reconciliation, sound alerts, and email.
7. Run security/privacy review, quota tests, failure tests, recovery test, menu/pricing checks, and owner acceptance testing.
8. Configure production secrets and Stripe live mode only after release gates pass. Do not enable paid services or purchase a domain without owner approval.

## 9. Decisions still needed before implementation or launch

- Owner approval of Cloudflare Workers Free + D1 Free as the starting stack.
- Whether to launch initial testing on a provider hostname or use a custom domain.
- Which owner inbox receives backup alerts and which email provider to use.
- Final menu, prices, options, combos, and promotions before live checkout.
- Stripe payment methods and fees for the owner's Stripe account.
- Customer-facing cancellation wording and related business policy before launch.
- Monitoring and recovery thresholds to be defined during detailed design.

## 10. Sources checked

- [Cloudflare Workers pricing and plan limits](https://developers.cloudflare.com/workers/platform/pricing/)
- [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare D1 pricing and limits](https://developers.cloudflare.com/d1/platform/pricing/)
- [Cloudflare D1 Time Travel and backups](https://developers.cloudflare.com/d1/reference/time-travel/)
- [Cloudflare React + Vite on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/)
- [Supabase pricing](https://supabase.com/pricing)
- [Render pricing](https://render.com/pricing)
- [Vercel commercial-use restriction for Hobby](https://vercel.com/docs/limits/fair-use-guidelines)
- [Stripe Canada pricing](https://stripe.com/en-ca/pricing)
- [Stripe webhook duplicate-event handling](https://docs.stripe.com/webhooks)
