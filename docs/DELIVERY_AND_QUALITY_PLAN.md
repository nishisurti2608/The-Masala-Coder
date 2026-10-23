# TMC Pickup Ordering Website

> Storage decision update: the owner selected MongoDB Atlas Free on October 22, 2026. The app has since completed a verified Atlas sandbox cutover. D1-specific material below describes the earlier design/source. See [current migration decision and evidence](MONGODB_MIGRATION.md); this note does not approve other draft decisions or a public release.
## Delivery and Quality Plan

**SDLC phase:** Delivery and quality planning  
**Version:** 0.1 draft  
**Status:** For owner review; no implementation has started  
**Prepared:** October 22, 2026  
**Inputs:** Owner-approved SRS v1.0; approved Cloudflare Workers Free + D1 Free solution; system architecture/design draft v0.1

## 1. Purpose

This plan turns the approved requirements and architecture into an ordered, testable delivery sequence. It defines the MVP backlog, test approach, environments, owner acceptance checks, release gates, and recovery steps. No launch date is committed here; scope and quality gates come first.

## 2. Delivery principles

- Build only approved MVP scope. Keep delivery integrations, printer support, dynamic prep estimates, revenue analytics, and customer self-service refunds out of this release.
- Make checkout fail closed: do not start payment if the order cannot be safely priced and stored; do not send an order to the kitchen before server-confirmed payment.
- Use Cloudflare Workers Free + D1 Free and Stripe test mode during development. Do not allow automatic paid-plan upgrades or incur domain/service purchases without the owner's approval.
- Test payment/order failures and recovery as carefully as the happy path.
- Keep the kitchen view simple for the single existing laptop and shared admin account.
- Maintain a link from each implemented feature to its requirement and acceptance test.

## 3. MVP backlog and sequence

Priority meanings: **P0** required for a safe MVP; **P1** required for normal MVP operation; **P2** owner setup or content dependency before public launch.

| Order | Feature/work package | Priority | Depends on | Completion evidence |
|---|---|---:|---|---|
| 1 | Project foundation: repository, React + Vite/Worker scaffold, local development instructions, separate test/production configuration | P0 | Delivery plan approval | App runs locally and in Cloudflare preview; no secrets in source control |
| 2 | D1 schema, migrations, seed menu, settings, order/payment records, idempotency storage | P0 | 1 | Fresh database can migrate and seed; repeat migration behavior documented |
| 3 | Admin sign-in, shared dashboard shell, order polling/live refresh, sound and visual alerts | P0 | 1–2 | Login protections pass; order cards do not show aggregate revenue |
| 4 | Menu/admin controls: item out of stock/restore, pause/resume orders, operating settings | P1 | 2–3 | Admin changes are persisted; public menu and checkout reflect changes |
| 5 | Customer menu/cart/checkout information and pickup choice | P0 | 2, owner-approved menu data | Guest checkout works; name, phone, email required; pickup only |
| 6 | Stripe hosted checkout and verified webhook flow | P0 | 2, 5, Stripe test account | Paid order appears exactly once; unpaid/abandoned payment creates no kitchen ticket |
| 7 | ASAP and scheduled pickup windows, business hours, 12:30 a.m. default cutoff | P0 | 5–6, approved time edge rules | Time-zone and midnight boundary cases pass in America/Toronto |
| 8 | Customer email reference, secure order access, add-only order additions with separate payment | P1 | 6, email provider, order-access design | Correct email/order number grants access; removal is rejected; failed addition payment changes nothing |
| 9 | Laptop heartbeat, checkout pause, backup email, reconnect and payment reconciliation | P0 | 3, 6, email provider | Disconnect and recovery scenarios pass; checkout pauses when dashboard is stale |
| 10 | Accessibility, privacy/security checks, performance/quota checks, owner UAT, operational guide | P0 | 1–9, final menu/policies | Release gates in Sections 6–7 pass and owner signs off |

## 4. Dependencies and owner inputs

| Input | Needed for | State |
|---|---|---|
| Cloudflare account and permission to use Workers/D1 | Scaffold and test deployment | To confirm during setup; no account changes yet |
| Stripe account and test-mode access | Checkout and webhook integration | Owner setup required; no live credentials in chat or repository |
| Authoritative menu, prices, options, combos, promotions, tax treatment | Accurate checkout and UAT | Pending owner-supplied final data |
| Owner alert inbox and email sender/provider | Customer reference and outage alerts | Open |
| Domain decision | Public launch | Provider hostname can be used for initial testing; custom domain optional |
| Addition ready-time rule | Order additions | Open; customer addition must update displayed ready time |
| Dashboard heartbeat stale threshold | Connectivity gate | Design proposal: heartbeat every 30 seconds; stale after 90 seconds; owner review required |
| Cancellation wording and refund procedure | Public launch | Owner policy states 20% retained / 80% refund; wording and operating steps need review |
| Customer data retention/deletion policy | Public launch | Open |

## 5. Test strategy

Testing begins with the highest business risks: payment correctness, kitchen order integrity, customer data protection, timing, and recovery. Test cases must use the requirements/acceptance identifiers from the SRS and record outcome, evidence, defect, and retest result.

### Test levels

| Level | What it verifies | Examples |
|---|---|---|
| Unit | Small pricing, availability, timing, validation, and state-transition rules | Modifier totals; promotion validity; order cutoff; invalid status change |
| Integration | Worker, D1, Stripe test mode, and email provider work together | Checkout session persisted; webhook updates the correct order; email retry does not duplicate orders |
| End-to-end | Complete customer and kitchen workflow in a browser | Guest menu-to-paid-order; scheduled order appears at selected window; add item and repay |
| Security/privacy | Unauthorized access and sensitive data controls | Order lookup rate limits; admin authentication; no raw card data; no secrets/PII in logs |
| Accessibility/responsive | Usable customer flow across common sizes and keyboard/screen-reader basics | Menu/cart/checkout keyboard navigation; contrast and labels; laptop dashboard at target resolution |
| Resilience/recovery | Failure behavior, reconnect, idempotency, backup, restore | Worker/DB unavailable; laptop disconnect; webhook duplicate; email outage; D1 restore drill |
| Owner UAT | Staff/customer use cases match TMC operations | Owner completes test order, manages ticket, marks out of stock, pauses orders, and checks alerts |

### Required critical scenarios

1. Successful card payment creates one paid kitchen ticket and one customer email.
2. Declined, abandoned, or incomplete payment creates no kitchen ticket and no customer confirmation.
3. Duplicate and out-of-order Stripe webhook events do not duplicate or regress an order.
4. Browser success redirect arriving before the webhook does not falsely show order confirmed.
5. Worker or D1 failure before payment prevents checkout from starting.
6. Successful payment with a delayed webhook remains in processing state and is reconciled safely.
7. Kitchen laptop heartbeat expires; new checkout is blocked before payment; existing paid orders remain stored and appear after reconnect.
8. Backup email outage does not lose or duplicate the order; sending is retried safely.
9. ASAP order uses 30 minutes; scheduled windows are displayed in 30-minute increments and the ticket appears at the start of the selected ready window.
10. Open/closed hours, daylight-saving changes, 12:30 a.m. cutoff, after-midnight ready times, and Sunday opening are validated in America/Toronto.
11. Out-of-stock item and paused ordering cannot be purchased even if the customer has an old menu/cart open.
12. Customer order lookup requires order number plus checkout email; rate limits resist repeated guesses.
13. Customer can add but cannot remove/decrease; no addition is applied until its separate payment succeeds.
14. Refund is owner/staff-operated, amount and result are recorded, and the public policy wording matches the approved procedure.
15. Shared dashboard displays per-order total only and never an aggregate income total.
16. Test restore recovers a deliberately changed test database and reconciliation procedure is documented.

### Defect severity and release blocking

- **Critical:** Wrong/duplicate charge, unpaid ticket, paid order lost, unauthorized customer/admin data access, or inability to safely stop checkout. Blocks release.
- **High:** Core checkout, kitchen queue, order addition, or timing behavior fails for a normal supported case. Blocks release.
- **Medium:** Important non-core workflow issue with a safe documented workaround. Owner must explicitly accept before release.
- **Low:** Cosmetic or minor usability issue with no material effect on payment, order, privacy, or kitchen work. May be scheduled after launch with owner agreement.

## 6. Environments and configuration

| Environment | Use | Data and credentials |
|---|---|---|
| Local development | Build and unit-test changes | Synthetic menu/customer data; local secrets file excluded from Git |
| Cloudflare preview/test | Integration and browser testing | Separate D1 database, Stripe test keys/webhook secret, test email recipient; never production customer data |
| Production | Live customer ordering after release approval | Production D1, Stripe live keys, production email sender, restricted admin credential; secrets configured in provider dashboard only |

Environment isolation requirements:

- Separate test and production databases and Stripe keys; test data must not enter production.
- Store secrets in the hosting provider's secret store, not in `.env` committed to the repository, client bundle, documentation, or screenshots.
- Apply schema migrations first to preview/test, run smoke tests, then apply the same migration to production with a current backup/recovery point.
- Confirm no setting silently opts into paid Cloudflare services. Monitor free-tier usage and alert the owner before limits become a launch risk.

## 7. Release and rollback gates

### Release gates

Before enabling live payment:

1. All P0 backlog items are complete and accepted against linked SRS acceptance criteria.
2. Critical and High severity defects are closed; required payment, timing, privacy, and resilience scenarios pass.
3. Owner verifies final menu/prices, modifiers, combos, promotions, hours, cutoff, and pickup address.
4. Stripe live account is verified by the owner; test mode has passed end-to-end and webhook retry checks.
5. Admin access and account recovery are tested; no secrets are committed; privacy/retention and cancellation wording are approved.
6. Customer order reference and backup alert email are verified at the actual intended inbox.
7. Free-tier usage monitoring and no-auto-upgrade behavior are confirmed; owner accepts the free-tier service limits and recovery window.
8. D1 restore/reconciliation procedure and support contact are available to the owner.
9. Owner completes UAT and explicitly authorizes production ordering.

### Deployment and rollback approach

1. Deploy the tested build to Cloudflare preview and run a short smoke test.
2. Confirm the production D1 recovery point and record deployed version/commit.
3. Apply compatible database migrations, then deploy Worker/static assets. Avoid destructive schema changes in a release.
4. Verify menu, checkout availability, webhook, dashboard login, sound, order email, and a controlled low-value test transaction where the owner permits it.
5. If a release causes incorrect prices, payment/order mismatch, dashboard failure, or data exposure: pause online ordering immediately; preserve order/payment records; revert the Worker/site to the last known good version where compatible; do not roll back or discard payment records blindly.
6. Reconcile Stripe payments against D1 pending/paid records before reopening orders. Refund or customer contact is owner-authorized and follows the approved procedure.
7. Reopen only after the affected acceptance tests pass and the owner confirms readiness.

Database recovery is separate from code rollback. Restore D1 only when needed, preserve an export/current state where possible, and reconcile any Stripe transactions around the recovery point to avoid lost or duplicated orders.

## 8. Owner acceptance/UAT checklist

The owner uses the Cloudflare preview and Stripe test mode to verify:

- Customer can browse the final approved menu, customize items, choose pickup timing, pay, and receive order reference.
- Kitchen laptop shows only paid/due orders, sounds an alert, displays order amount, and supports New / Preparing / Ready / Picked up.
- Scheduled ticket appears at the start of the selected ready window; ASAP shows 30 minutes.
- Owner can pause ordering, mark items out of stock, restore items, and resume ordering.
- Customer can add an item/extra using the order number and email, pay the added amount, and see the update; removal is not available.
- Laptop disconnection pauses new checkouts; previously paid orders and recovery alert behave as designed when reconnected.
- Cancellation is routed to the restaurant; staff can follow the approved refund handling steps.
- No extra laptop/tablet/printer or added hardware is required.

Record each result as **Pass**, **Fail**, or **Not tested**, attach a short note/evidence, and track all failures to resolution or explicit owner acceptance.

## 9. Risks and contingency plan

| Risk | Planned response |
|---|---|
| Free-tier quota or outage stops ordering | Website shows ordering paused, no auto-upgrade; owner uses phone ordering as an operational fallback while issue is resolved. Any payment in progress is reconciled with Stripe before confirming. |
| Customer is charged but order does not appear | Keep checkout page in processing state; reconcile payment/session with Stripe and D1; owner contacts customer if required; never ask customer to pay again until original state is known. |
| Kitchen laptop or local internet fails | New orders are blocked based on heartbeat; existing paid orders remain on server; backup email alerts owner; restore queue after reconnect. |
| Stripe/email service unavailable | Pause affected flow if payment/order confirmation or mandatory receipt/alert cannot meet the agreed operating rule; do not substitute an untested manual payment path. |
| Owner account or secret is compromised | Pause ordering if payment/security is at risk, rotate affected credentials, review access/logs, then resume after validation. |
| Database needs restoration | Follow tested restore runbook; reconcile Stripe around the selected restore point; confirm current open tickets with owner before resuming. |

## 10. Next SDLC gate

Owner review of this delivery and quality plan is required before implementation. After approval, prepare the project repository/scaffold and implementation conventions, then build the first P0 foundation feature in test environments. Production launch requires a separate explicit owner acceptance after verification and UAT.
