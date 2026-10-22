# Software Requirements Specification (SRS)
## TMC Pickup Ordering Website

**Version:** 1.0 approved requirements baseline  
**Status:** Owner-approved for solution analysis; not approved for implementation or launch  
**Prepared and approved:** October 22, 2026

## 1. Purpose

This SRS records the owner-approved MVP requirements for TMC’s pickup-ordering website and shared kitchen/admin dashboard. Deferred decisions are listed in Section 8 and must be resolved at the indicated later stage. No technical stack or implementation platform has been selected.

## 2. Business objectives

- Reduce phone calls used to place pickup orders.
- Increase paid orders placed through the website.
- Reduce food waste from uncollected orders by requiring online payment before kitchen order creation.
- Provide a basic shared dashboard on the existing laptop.

Numeric targets and the baseline for phone calls and online orders remain open. Establish a measurement method before setting numeric targets.

## 3. Stakeholders and operating context

- **Owner:** Business decision-maker; handles or oversees refunds and basic administration.
- **Staff:** Shared users of one existing laptop and kitchen/admin dashboard.
- **Customers:** Place and manage pickup orders as guests.
- **Restaurant:** TMC, 1725 Matheson Blvd, Unit 3, Mississauga, ON L4W 1Z1.
- **Support phone:** (647) 876-8813.
- **Timezone:** America/Toronto.
- **Hours:** Monday–Saturday 10:00 a.m.–1:00 a.m.; Sunday 11:00 a.m.–1:00 a.m.
- **Brand colors:** Black, #F5C033, #EE3239, #AFC078.

## 4. Scope

### 4.1 MVP scope

- Responsive pickup ordering website; no restaurant-managed delivery.
- Guest checkout, no customer account required.
- Required checkout fields: customer name, mobile number, and email.
- Menu structure that supports items, options/add-ons, combos, and promotions; final menu/prices pending.
- Admin can pause and resume all online ordering from the dashboard.
- Admin can mark menu items out of stock so customers cannot add them to new orders, and restore availability when they are back in stock.
- Stripe online payment required for each order; no pay-at-pickup.
- Create and send the order to the kitchen only after server-side verification of successful payment. A pending checkout record may exist before payment, but it is not a confirmed order or kitchen ticket.
- One shared kitchen/admin dashboard on the existing laptop with one shared admin account; no separate staff roles in the MVP.
- Show each order's amount on its kitchen card, but do not show aggregate income totals or revenue analytics.
- Play a sound on the kitchen laptop for new paid orders and customer-added items.
- Customers can choose ASAP or Schedule for later today. Show a time picker only for scheduled orders, using 30-minute windows (for example, 11:30 a.m.–12:00 p.m. and 12:00–12:30 p.m.).
- Initial preparation interval: 30 minutes for ASAP orders. A scheduled order first appears on the kitchen laptop at the start of its selected 30-minute ready window and should be ready by the end of that window.
- No future-date scheduling in the MVP.
- Stop accepting new orders at 12:30 a.m. by default; owner can change the cutoff.
- An order submitted at the 12:30 a.m. cutoff may show 1:05 a.m. as ready; owner confirmed this is acceptable for now.
- Customer may add items or extras until the order is marked Ready; customer cannot remove items themselves.
- Charge the added amount before applying an order addition; then update the kitchen ticket and ready-time display.
- Customer calls the restaurant for cancellation/refund requests; owner/staff handles the refund. The owner's stated policy is to retain 20% of the total payment and refund 80%; customer-facing wording must be reviewed before launch.
- Customers access an order for additions using both the order number emailed to them and the email address entered at checkout.
- On a kitchen-laptop connection loss, keep the website available but pause new checkouts. Retain paid orders so they reappear on the kitchen dashboard after reconnection, and send a backup email alert to the restaurant's designated inbox. If payment/order processing cannot safely verify and retain an order, stop checkout before taking payment.

### 4.2 Deferred

- Dynamic prep-time calculations based on workload or order contents.
- Additional kitchen devices or a printer.
- Uber Eats, DoorDash, or Skip integration into the dashboard.
- Future-date scheduled orders.
- Customer self-service item removal, cancellation, or refunds.
- Revenue totals/analytics on the shared kitchen screen.

## 5. Functional requirements

Status: **Confirmed** means directly approved by owner; **Open** means a decision is needed; **Proposed** means recommended, not approved.

### 5.1 Customer and checkout

| ID | Requirement | Status |
|---|---|---|
| FR-001 | Customer can order without creating an account. | Confirmed |
| FR-002 | Require name, mobile number, and email at checkout. | Confirmed |
| FR-003 | Email the customer’s order reference after payment succeeds; SMS verification is not wanted due to cost. | Confirmed |
| FR-004 | Require the emailed order number and checkout email address to access an order for additions. | Confirmed |
| FR-005 | Pickup ordering only. | Confirmed |

### 5.2 Menu and promotions

| ID | Requirement | Status |
|---|---|---|
| FR-010 | Support menu items, categories, options, add-ons, combos, and promotional prices. | Confirmed |
| FR-011 | Define menu and promotion administration in solution analysis; menu content and prices will be supplied by the owner before checkout is enabled. | Deferred to solution analysis |
| FR-012 | Owner supplies the authoritative menu, prices, options, combos, and promotion rules before live checkout. | Confirmed |
| FR-013 | Admin can mark a menu item out of stock to prevent customers from adding it to new orders, and restore it when available again. | Confirmed |
| FR-014 | Admin can pause and resume all online ordering from the shared dashboard. | Confirmed |

### 5.3 Payment and order creation

| ID | Requirement | Status |
|---|---|---|
| FR-020 | Stripe is required; pay-at-pickup is unavailable. | Confirmed |
| FR-021 | Create and send an order to the kitchen only after server-side confirmation of successful payment. | Confirmed |
| FR-022 | Failed, cancelled, or incomplete payment must not create a kitchen order. | Confirmed |
| FR-023 | TMC application must not store raw card details. | Confirmed |
| FR-024 | Prefer Stripe-supported payment methods with the lowest overall cost, provided payment is confirmed before the order is sent to the kitchen. Verify current Canadian fees, availability, and payment confirmation timing before selecting launch methods. | Confirmed preference; exact methods open |

### 5.4 Pickup timing and cutoff

| ID | Requirement | Status |
|---|---|---|
| FR-030 | Support ASAP and same-day scheduled pickup orders. | Confirmed |
| FR-031 | Show an initial 30-minute estimate for ASAP orders. For scheduled orders, the customer selects a 30-minute ready window and the order should be ready by the end of that window. | Confirmed |
| FR-032 | Scheduling is limited to today in America/Toronto; no future dates in the MVP. | Confirmed |
| FR-033 | Default order cutoff is 12:30 a.m.; the owner can change it. | Confirmed |
| FR-034 | An order submitted at 12:30 a.m. may show 1:05 a.m. ready time. | Confirmed |
| FR-035 | Dynamic estimates based on order contents or restaurant busyness are deferred. | Confirmed |
| FR-036 | Offer ASAP or Schedule for later today; display the time picker only for scheduled orders, in 30-minute windows (for example, 11:30 a.m.–12:00 p.m. and 12:00–12:30 p.m.). | Confirmed |
| FR-037 | Show a scheduled order on the kitchen dashboard at the start of its selected 30-minute ready window; it should be ready by the end of the window. | Confirmed |

### 5.5 Kitchen/admin dashboard

| ID | Requirement | Status |
|---|---|---|
| FR-040 | Provide one shared web dashboard on the existing laptop. | Confirmed |
| FR-041 | Keep the shared screen order-focused; exclude aggregate income totals and revenue analytics. | Confirmed |
| FR-042 | Staff can see newly paid orders and order additions; each order card shows the order amount. | Confirmed |
| FR-043 | Order statuses are New, Preparing, Ready, and Picked up; one shared admin account is used for the MVP. | Confirmed |
| FR-044 | Staff can move an order through the statuses and mark it Ready and Picked up. | Confirmed |
| FR-045 | Play a sound on the kitchen laptop for new paid orders and customer-added items. | Confirmed |
| FR-046 | Send a backup email alert for a paid order that cannot be shown because the kitchen laptop is disconnected; exact inbox is pending configuration. | Confirmed; address pending |

### 5.6 Additions and cancellation

| ID | Requirement | Status |
|---|---|---|
| FR-050 | Customer can add items/options until order is marked Ready. | Confirmed |
| FR-051 | Customer cannot remove items through self-service. | Confirmed |
| FR-052 | Additional payment must succeed before applying the change; update the kitchen ticket and ready-time display. | Confirmed |
| FR-053 | Customer calls (647) 876-8813 for cancellation; owner/staff handles refunds. | Confirmed |
| FR-054 | For cancellation requests handled by owner/staff, retain 20% of the total payment and refund 80%. Review customer-facing policy wording before launch. | Confirmed owner policy; wording review pending |

## 6. Non-functional requirements

| ID | Requirement | Status |
|---|---|---|
| NFR-001 | Use the existing laptop as the MVP dashboard device; do not require additional hardware. | Confirmed |
| NFR-002 | Avoid unpaid orders and duplicate kitchen orders through reliable payment verification and order creation. | Confirmed |
| NFR-003 | Protect customer contact information and restrict order access to intended customer/staff. | Required; specific controls open |
| NFR-004 | Minimize additional spending and identify unavoidable costs before technology choices. | Confirmed |
| NFR-005 | Define accessibility, performance, backup, and availability targets. | Open |
| NFR-006 | Preserve paid orders during a temporary kitchen-laptop disconnection and display them after reconnection; pause new checkout while the dashboard is unavailable. | Confirmed |
| NFR-007 | Do not accept payment when the system cannot safely verify payment and retain the associated order. | Confirmed |

## 7. Acceptance criteria

| AC ID | Acceptance check | Requirements |
|---|---|---|
| AC-001 | A guest can order without an account. Checkout requires name, mobile number, and email; only pickup is offered. After payment succeeds, the customer receives an emailed order reference. | FR-001–005 |
| AC-002 | Checkout uses Stripe. A failed or incomplete payment produces no kitchen ticket. A successfully verified payment produces one paid order and one kitchen ticket, including when payment events are retried. Raw card details are not stored by TMC. | FR-020–024, NFR-002, NFR-007 |
| AC-003 | Menu supports items, categories, options/add-ons, combos, and promotions. Admin can mark an item out of stock and restore it; out-of-stock items cannot be added to new orders. Admin can pause and resume all online ordering. | FR-010–014 |
| AC-004 | ASAP orders display a 30-minute ready estimate. Scheduled ordering is limited to today, shows 30-minute ready windows only after Schedule is selected, and a ticket appears at the start of the selected window with readiness due by its end. New orders stop at the configured cutoff (12:30 a.m. default); a 12:30 a.m. order may show 1:05 a.m. ready. | FR-030–037 |
| AC-005 | The shared laptop dashboard requires the single shared admin account. Orders support New, Preparing, Ready, and Picked up; each order card shows its amount but no aggregate revenue. New paid orders and customer additions play a sound. A paid order affected by laptop disconnection is retained, triggers a backup email, and appears after reconnection. | FR-040–046, NFR-001, NFR-006 |
| AC-006 | To access an order for additions, a customer supplies the emailed order number and checkout email. Customers may add items/options until Ready, cannot remove items, and added charges must be paid before the kitchen ticket changes. Cancellation requests go to the restaurant by phone; staff handles the refund under the stated 20% retention / 80% refund policy. | FR-004, FR-050–054 |
| AC-007 | Customer contact information and order access are protected by controls defined during solution analysis. | NFR-003 |
| AC-008 | When the kitchen laptop is disconnected, new checkout is paused while the website remains available. When payment/order processing cannot safely verify and retain an order, checkout is stopped before payment is accepted. | NFR-006, NFR-007 |

## 8. Deferred decisions and release gates

The owner approved carrying these items forward with the SRS baseline. They do not change the confirmed MVP workflow, but the applicable release gates below must be met.

| Item | Owner / team action | Required by |
|---|---|---|
| Stripe methods and current Canadian fees | Select the lowest-cost Stripe-supported method(s) that confirm payment in time for order acceptance. | Before payment integration is finalized |
| Menu, prices, options, combos, and promotions | Owner supplies authoritative data. | Before live checkout |
| Menu and promotion administration | Define the basic admin workflow; preserve confirmed out-of-stock and pause-order controls. | Solution analysis |
| Backup alert inbox | Provide an existing restaurant inbox for paid-order fallback alerts. | Before operational testing |
| Cancellation policy wording | Review customer-facing terms for the 20% retention / 80% refund policy. | Before launch |
| Success measurement | Establish a phone-order baseline and a practical measure for reduction. | Before post-launch evaluation |
| Accessibility, performance, backup, availability targets | Set targets appropriate for the chosen solution. | Solution analysis and test planning |
| Hosting, domain, and operating costs | Compare options and disclose unavoidable ongoing costs. | Before technology selection is approved |

## 9. Requirements traceability matrix

| Requirement IDs | Acceptance criteria | Verification evidence |
|---|---|---|
| FR-001–005 | AC-001 | Guest checkout test; required-field validation; pickup-only flow; email reference and secure order access tests |
| FR-010–014 | AC-003 | Menu option/combo/promo tests; out-of-stock and restore test; pause/resume ordering test |
| FR-020–024 | AC-002 | Stripe test-mode success, failure, and retry tests; confirm no duplicate/unpaid ticket; verify no raw card data stored |
| FR-030–037 | AC-004 | ASAP estimate, scheduled-window selection/display, kitchen timing, cutoff, and after-midnight boundary tests |
| FR-040–046 | AC-005 | Dashboard login, amount visibility, status transitions, sound alerts, offline/reconnect queue and backup email tests |
| FR-050–054 | AC-006 | Order lookup, add-only restrictions, additional payment, ticket update, and staff-handled refund workflow tests |
| NFR-001–002, NFR-006–007 | AC-002, AC-005, AC-008 | Device check; payment idempotency; dashboard disconnection and service recovery tests |
| NFR-003–005 | AC-007 and Section 8 | Security/privacy review; cost review; accessibility, performance, backup, and availability test plan |

## 10. Approval and phase gate

- **Owner decision:** Approved in conversation on October 22, 2026, with the decisions in Section 8 carried forward.
- **Approval scope:** This baseline authorizes solution analysis, technology evaluation, and architecture documentation. It does not authorize implementation or launch until required release gates are satisfied.
- **Next SDLC phase:** Solution analysis and technology/architecture options, including cost comparison. No stack has been selected.

