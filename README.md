# TMC Pickup Ordering

Pickup ordering website for TMC, Mississauga. The homepage includes a food hero, featured menu items, quick-add side, category browsing, and pickup/location details. The storefront includes the owner's corrected 46-item menu and prices in `src/App.tsx`, photos for every item, category filters, search, and a preview cart with quantity controls and a subtotal in Canadian dollars before tax. The black header uses the supplied **TMC — The Masala Coder** logo, five navigation links and direct restaurant delivery links with provider logos.

**Local sandbox checkout is implemented; real payments remain disabled.** A separate [public client menu preview](https://tmc-menu-client-preview.boldlemon.chatgpt.site) has no checkout, kitchen API or database connection. The local app's cart has guest name/mobile/email validation and a server-calculated subtotal, 13% HST, and CAD total. Checking the total sends only menu IDs and quantities. Starting a sandbox payment saves synthetic guest details and a pending test checkout in MongoDB Atlas, then opens Stripe-hosted Checkout. Only a verified, independently checked Stripe test payment creates a paid kitchen ticket. Use made-up guest details and Stripe test cards only.

The initial kitchen dashboard is at **http://127.0.0.1:5174/#kitchen**. It supports local sign-in, paid test tickets, New → Preparing → Ready → Picked up, sound/visual alerts, pausing test checkout, and searchable order history. **View all order history** includes picked-up orders and clearly labelled incomplete checkouts; open a record for customer contact details, saved items, HST/total, Toronto timestamps, status timeline and Stripe references. History is protected by the kitchen login and reads MongoDB Atlas; it is not a backup. Scheduling, customer additions, email, item-stock administration, production authentication review/recovery, and complete operational recovery remain unfinished. Home, Pickup Menu, About Us, Kitchen, and test order status use hash navigation and share the local app.

## Database transition

The app now uses **MongoDB Atlas Free** for shared sandbox storage, with Cloudflare hosting/runtime. Menu, kitchen credentials, sessions, test orders, payment records and history read/write Atlas. The original local D1 files are preserved only as a pre-cutover rollback source; they are no longer updated by the app. Missing or unavailable MongoDB fails closed without local fallback. See [MongoDB transition](docs/MONGODB_MIGRATION.md) for migration evidence and remaining release checks.

Run `npm run setup:mongodb` to privately configure Atlas connectivity; `npm run mongodb:check` verifies it. Credentials stay in ignored `.dev.vars`, never chat or browser code. The verified sandbox database is `tmc_sandbox`.
Kitchen tickets and history now show **Loyal customer** from the sixth distinct paid order under the same checkout email (case/whitespace ignored). Pending or refunded orders do not qualify. This is a staff label, not a discount or verified customer account.

## Current architecture

- React + TypeScript + Vite for the browser app.
- Cloudflare Workers with static assets for the API and website runtime.
- MongoDB Atlas Free for sandbox application data, using the official Node.js driver.
- Stripe-hosted Checkout and verified webhooks for local sandbox payments only.
- Cloudflare Workers Free + MongoDB Atlas Free remain the selected tiers for the local ordering app; its APIs are not publicly deployed. The isolated static client preview is published through Sites. No paid plan is enabled.

## Public restaurant menu

The current public in-store menu is [TMC Restaurant Menu on Netlify](https://tmc-restaurant-menu.netlify.app). Netlify project ID: `ffa9b8a4-2b87-4379-a524-901e6325bf96`, under team `nishisurti2608` (Free tier). `netlify.toml` builds and publishes only the static menu, without the ordering Worker. The site was published using a manual CLI deploy; automatic GitHub deploys are not connected. To update it, run the menu build, then `netlify deploy --site ffa9b8a4-2b87-4379-a524-901e6325bf96 --dir client-menu-preview/dist --no-build --prod`. It displays 46 dishes grouped by category, with photos, unchanged prices, category filters and search. It has no homepage, pickup messaging, cart, checkout, tracking, delivery links, or location sections. The ordering app remains separate.

Run `node scripts/build-client-preview.mjs` from the app root to refresh the public HTML, CSS, images and browser bundle from `src/PublicPreview.tsx`, `src/PublicPreview.css`, and shared menu data. The optional Sites mirror at https://tmc-restaurant-menu.speedysnail17.chatgpt.site is retained with its identity in `restaurant-menu/.openai/hosting.json`. To update that mirror, copy the generated `client-menu-preview/dist/` into `restaurant-menu/dist/`, then synchronize and publish that snapshot through the Sites workflow. Never upload the main app's Worker artifacts or `.dev.vars`.

The original `client-menu-preview/.openai/hosting.json` is retained as a record of the older site on the other account. That older URL and QR code still open the older publication. Use the new restaurant-menu URL for new QR codes. Use QR codes pointing to the Netlify address for the current deployment. Pushing this GitHub repository alone does not publish these manually deployed sites.

## Requirements source

The current phase documents are in [`docs/`](docs/README.md). Work must remain within the approved MVP requirements. Do not add live checkout or create external resources before its implementation and launch gates are complete.

## Run locally

Requirements: Node.js 22.16 or newer and npm (including the built-in SQLite test module).

```sh
npm install
npm run dev
```

Configure the ignored settings with `npm run setup:test` and `npm run setup:mongodb` before using the shared sandbox. Existing Atlas records and kitchen credentials are used; do not rerun the one-time data migration against a live target.

The dev script binds only **127.0.0.1:5174** and fails if that port is occupied, so the app and webhook listener always use the same address. `GET /api/health` checks that the local Worker can query the verified Atlas sandbox and returns `storage: "mongodb"`. No real customer orders or payments are accepted.

For sandbox setup, sign-in and a complete test walkthrough, see [Local Stripe test environment](docs/STRIPE_TEST_ENVIRONMENT.md). Run `npm run setup:kitchen` to choose the shared username (default `admin`) and password through hidden prompts. This updates the shared Atlas kitchen account and signs out old sessions. The old `.kitchen-test-access.local` access code is retired. Stripe secrets stay in ignored `.dev.vars`; never paste them into chat or commit them.

The Worker compatibility date is pinned to `2026-10-19`, which the installed local runtime supports. When updating it, verify that `npm run dev` and `npm run preview` can start with the installed Cloudflare tooling.

After starting the dev server, verify the API:

```sh
curl --fail http://127.0.0.1:5174/api/health
curl -i -X POST http://127.0.0.1:5174/api/checkout
```

The health check must return HTTP 200 with `status: "ok"`; the production `/api/checkout` route must return HTTP 404. Sandbox checkout uses `/api/test/checkout` and is blocked unless loopback testing, sandbox credentials, kitchen presence, manual online status, menu pricing and MongoDB persistence are verified.

## Server pricing and original D1 data

`POST /api/cart/quote` validates IDs, quantities and availability against MongoDB prices. It adds the owner-approved 13% HST once on the subtotal (nearest cent, half up), returning integer CAD amounts and `checkoutEnabled: false`. It is an estimate, not payment proof or an order. Request limits remain 50 distinct IDs, 99 units per item and 8 KiB JSON. Missing/inactive/out-of-stock items and database failure are rejected without browser-price fallback.

The SQL migrations and local D1 files remain for historical tests and migration verification. Do not delete them or manually set the app back to D1 after new Atlas writes. They are a pre-cutover snapshot, not an ongoing backup. The remote D1 UUID remains a deliberately unusable placeholder. `mongodb:migrate` and `mongodb:cutover` are guarded one-time migration commands; follow the transition document rather than rerunning them on the active target.

## Checks

```sh
npm run lint
npm test
npm run build
npm run preview
```

## Deploying

Deployment is intentionally not configured. Do not run `npm run deploy` until the owner has completed account setup, the Atlas production database/security/recovery configuration is verified, the implementation is tested in preview, and production release gates are approved. Do not enable paid services or buy a domain without owner approval.

## Secrets

Local sandbox testing uses `.dev.vars`. `npm run setup:test` creates local-only settings; `npm run setup:kitchen` stores only a salted password hash in Atlas; `npm run setup:stripe` accepts a sandbox key through a hidden terminal prompt. `npm run stripe:listen` saves the webhook signing secret locally with output redaction and uses the same sandbox key as the app. All secrets and test access files are ignored by Git. The build may emit `.dev.vars` into the ignored Worker build directory; it is not part of `dist/client` and must never be published. Never put Stripe keys, email credentials, admin passwords, or customer data in source code or Git.

## Repository status

- Project has its own local Git repository.
- GitHub remote: [The-Masala-Coder](https://github.com/nishisurti2608/The-Masala-Coder).
- React + Vite storefront and local Worker/D1 foundation are present.
- Automated tests cover storefront rendering, menu/database parity, HST rounding, forged prices, invalid quantities, stock/availability checks, database failure, guest field validation, and blocked payment/kitchen routes. Node.js 22 may print experimental SQLite and type-stripping notices.
- Local cart keyboard checks and remaining implementation decisions are recorded in [`docs/IMPLEMENTATION_PROGRESS.md`](docs/IMPLEMENTATION_PROGRESS.md).
- Cloudflare Workers Free + MongoDB Atlas Free are the selected tiers. Public deployment and live payments require separate explicit release approval.

## Kitchen workspace, tracking and email tests

Open http://127.0.0.1:5174/#kitchen and sign in. The sidebar provides Overview, Live orders, Order history, Customer emails and Kitchen settings. Operational counts show waiting/preparing/ready tickets; there are no revenue totals. Queue polling, kitchen presence and enabled alarms continue while using other sidebar sections. History retains saved checkout/contact/item/payment/status details for investigation.

Customers can use **Track order** (http://127.0.0.1:5174/#track) with their order number and checkout email. The tracker checks the server every five seconds: Order accepted (verified payment saved), Preparing order, Ready for pickup, then collected. The first step means the paid order reached the kitchen; staff acceptance moves it to Preparing. A browser redirect alone never confirms payment. Connection failures show the last confirmed state. Lookup grants a hashed-at-rest, eight-hour tracking credential; the sandbox shares a ten-lookups-per-15-minute limit. Production abuse controls remain a release gate.

For free local email testing, create a Resend account and a sending API key yourself, then run:

```sh
npm run setup:email
```

Enter the key through the hidden prompt and your Resend account email. The script submits one clearly labelled setup test before saving settings in ignored `.dev.vars`; restart `npm run dev` afterwards. **All sandbox order emails go only to this configured test address**, using Resend's testing sender. Do not enter a key in chat. Real customer sending needs an approved verified sender before release; no domain purchase or paid plan is authorized.

New verified payments and saved Preparing/Ready changes queue email snapshots in the same Atlas transaction. Past orders are not automatically emailed. Customer emails shows previews, queued/rejected/review-required messages and provider acceptance. Submitted does not prove inbox delivery. One pending message is processed after successful payment/status/presence requests or the authenticated Process pending email button. Retries reuse a fixed payload and idempotency key; uncertain submissions older than 23 hours require review. This local dispatcher depends on incoming activity; unattended retry scheduling, delivery webhooks and the disconnected-kitchen backup alert remain release work.

`npm run mongodb:prepare` safely creates required runtime collections/indexes without changing orders. `npm run test:mongodb` exercises synthetic data in isolated temporary Atlas collections and removes only those test collections. It does not send external emails.

After Stripe sandbox payment, customers return **directly to a dedicated live tracker for their own checkout**. They do not need to enter an order number/email again. The private `#payment/<token>` return page first waits for server verification, then shows Accepted → Preparing → Ready. The separate Track order lookup is for returning later or from another browser. Keep the private tracker URL to yourself. Local-only/sandbox restrictions still apply.

## Busy kitchen and pickup availability

In the kitchen dashboard, **Pickup preparation time → Update pickup time** sets a manual estimate (15–120 minutes, in five-minute steps). It updates all paid ASAP orders still waiting/preparing to that many minutes from now, and sets the duration for newly verified payments. Customers see the saved estimate on their trackers, including an update notice. Ready/picked-up orders stay unchanged. The initial default remains 30 minutes. Changes are recorded in order history and safely deduplicated on retry.

**Go offline** stops new pickup checkout across the site; **Go online** restores availability subject to hours and the usual checks. Existing paid orders remain visible and trackable; payments already in progress are still safely processed after verification. Heartbeats cannot silently undo the offline setting. See [manual pickup controls](docs/MANUAL_PICKUP_CONTROLS.md).

For an individual ticket, use **This order: ready in (minutes) → Update this order** on its New/Preparing card. The time counts from when you save. Only that customer’s estimate changes; other tickets and the new-order default stay unchanged. Their live tracker updates automatically. The separate **Update all waiting orders** control is under Kitchen settings. Neither time control accepts an order or changes its payment amount.

When the kitchen is offline, customers see **Kitchen is closed** on the website. Add-to-cart, quick-add, quantity increases, checkout review and payment are disabled, while menu browsing and already-paid tracking stay available. Availability refreshes automatically; server checkout blocks new orders immediately according to saved kitchen state. Unknown/unavailable status also disables ordering.

Pickup availability is controlled by **Go offline / Go online** in Kitchen settings. Per the owner’s October 24, 2026 instruction, there is no automatic 12:30 a.m. cutoff or opening-hours checkout restriction. Keep the dashboard connected while taking orders; storage or kitchen connection failures still pause checkout safely. Customers see “temporarily unavailable” for connection problems and “Kitchen is closed” for a confirmed offline kitchen.

Menu update: Garlic Chutney is $1.00 and Spicy Dip is $1.49 in Extras. The dip photo uses the supplied product photo composited into the existing TMC chutney style. The static Netlify menu includes these changes. Migration `0010_spicy_dip_and_chutney_price.sql` preserves historical orders and is available for D1 fixtures; no active Atlas database was changed by this public-menu update.

Burger-category update: Spicy Dip appears in both Extras and Burgers & fries. Cheddar Cheese Slice is a separate $0.99 burger-category item with its own TMC-style photo; the existing Extra Cheese item stays separate. No active Atlas data is changed by this static menu publication.
