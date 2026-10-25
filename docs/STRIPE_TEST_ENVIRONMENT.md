# Local Stripe test environment — implementation scope

This step implements FR-020–023 (verified test payment before kitchen visibility), FR-040–045 (one authenticated local test kitchen screen, statuses and alerts), and NFR-002/003/006/007 (idempotency, restricted access, retained paid orders and checkout blocked when kitchen presence/storage cannot be verified). It is not release approval.

The environment is loopback-only and rejects Stripe live keys and live events. Test orders are explicitly tagged in Atlas. Only ASAP pickup is supported in this test slice; scheduling, paid additions, email delivery, production credential recovery, public deployment and real payments remain disabled/pending. The local kitchen presence interval is 30 seconds and expires after 90 seconds, for testing the draft connectivity proposal; this is not approval of production thresholds.

The customer redirect is never payment proof. A signature-verified test event, independently rechecked with Stripe for test mode, paid status, currency, session identity, expected amount and metadata, is required. Database writes confirming a payment and inserting its ticket run in one MongoDB transaction. Failed writes return an error for Stripe retry. Paid test orders are retained when the laptop disconnects; email fallback is still a release blocker.

Setup instructions and verification results follow.

## Local setup

From the project terminal:

```sh
npm run setup:test
npm run setup:stripe
npm run setup:mongodb
npm run setup:kitchen
```

`setup:stripe` asks for a sandbox secret key through a hidden prompt. It rejects live keys. Keys are saved with file permissions restricted to the current user, in ignored `.dev.vars`. The app has no browser-side secret or card-entry fields.

In a separate terminal, keep this running:

```sh
npm run stripe:listen
```

The wrapper uses the same saved sandbox API key as the app through the CLI's environment, avoiding a mismatch with another account/sandbox selected in a global CLI login. It redacts the webhook signing secret and saves it into `.dev.vars`. `npm run stripe:login` is available if needed for other CLI use, but the listener authenticates with the locally saved key. Restart the dev server after changing credentials if Vite has not restarted automatically.

```sh
npm run dev
```

This binds only `127.0.0.1:5174` with a strict port, matching the CLI forwarding address. Do not start a second dev server if one is already running. There is no remote Cloudflare deployment or real-payment endpoint.

## Kitchen dashboard

Open **http://127.0.0.1:5174/#kitchen**. Run `npm run setup:kitchen` in your own interactive terminal first. Choose a username (Enter uses `admin`) and a password of 5–128 characters; enter the password twice through hidden prompts. Then sign in using that username/password. The old `.kitchen-test-access.local` code and `KITCHEN_TEST_ACCESS_HASH` setting are no longer accepted. Never paste your password into chat. To reset a forgotten password, run the same local setup command; it updates the current Atlas account and signs out all previous sessions. The command uses the Atlas sandbox only, leaves Stripe settings unchanged, and stores no plaintext password file. Keep this tab open; click **Enable alarm** once, then **Open storefront** to test in another tab.

The alarm uses a bright, rapid eight-note alternating pattern repeated every two seconds while any paid ticket is New. Click **Accept order & start preparing** on each New ticket. Only server-confirmed acceptance silences it; failures or other waiting New tickets keep it sounding. There is no separate dismiss button. **Test alarm** plays one burst when nothing needs acceptance. Enable it after each page reload and keep laptop audio on. Browser throttling or a sleeping/muted laptop can prevent audio.

The kitchen shows only verified paid test orders. Each card shows the order reference, customer test name, items, ready estimate, and that order's CAD amount. Staff can move New → Preparing → Ready → Picked up. Status changes are audited and invalid transitions are rejected. Picked-up orders leave the active screen but remain in Atlas. There are no revenue totals or analytics. A pause control stops new test checkout; existing paid orders remain retained.

Local sign-in uses a salted PBKDF2-SHA-256 password hash (100,000 iterations, random 128-bit salt) in the single-account Atlas collection, credential-version checks that invalidate older sessions on account changes, hashed session tokens in Atlas, HTTP-only SameSite Strict cookies, same-origin mutation checks, an eight-hour session expiry, and atomic admission of at most five sign-in attempts in 15 minutes (reset after successful login). Passwords and session cookies never appear in API responses. The local HTTP cookie intentionally omits Secure; public HTTPS cookie settings, work-factor/CPU-budget review and account recovery remain launch gates. All routes are guarded by the loopback URL and explicit local-test flag. Production authentication and recovery remain separate release work.

## Try a sandbox order

1. Keep the CLI listener and signed-in kitchen tab open.
2. In the storefront, add food, open Cart, and choose **Review pickup details**.
3. Use made-up contact details. **Check total with HST**, then choose **Pay with Stripe (test)**. The app revalidates prices, contact details, stock, manual online/pause state, kitchen presence and durable pending storage before creating a Stripe session.
4. Stripe-hosted Checkout displays **Sandbox**. Use a [Stripe test card](https://docs.stripe.com/testing), e.g. `4000 0012 4000 0000` (Canadian Visa), a future expiry and any valid test CVC. Never use a real card in testing.
5. After payment, the return page waits for the server-verified event. Only then does it show the test order reference. The kitchen gets one ticket and a visual/sound alert when enabled.
6. Move the order through the kitchen statuses. Picked-up tickets disappear from the active queue.

A pending return page does not mean accepted. If verification or storage fails, keep the pending record, retry webhook delivery or reconcile against the sandbox Stripe session, and do not ask the customer to pay again. The local listener must stay running; missing-listener recovery is not yet automated. Retry of the same checkout screen uses one saved idempotency token and stable Stripe parameters, rather than creating a second payment attempt automatically. Initial sessions last one hour; local retries are permitted for the first 30 minutes and status access lasts eight hours.

## Implemented API boundaries

- `GET /api/test/readiness`: readiness flags only; no secrets.
- `POST /api/test/checkout`: local, sandbox-only, server-priced ASAP Checkout; persists pending test records first.
- `POST /api/stripe/webhook`: raw-body SDK signature validation with five-minute timestamp tolerance; then retrieve the session from Stripe and match test mode, paid/complete state, amount, CAD currency, metadata, saved session and item snapshots. Confirm payment, ticket lines and idempotency event in one MongoDB transaction.
- `POST /api/test/order-status`: opaque token required; returns minimal status only.
- `GET /api/kitchen/history?q=…&page=…` and `/api/kitchen/history/:id`: staff-authenticated, read-only local test checkout history, 25 rows per page, literal text search and explicit detail fields. Includes pending attempts for troubleshooting, clearly separated from paid kitchen tickets. Never returns checkout access tokens, password hashes or raw card details.
- `/api/kitchen/login`, `/logout`, `/heartbeat`, `/orders`, `/status`, `/pause`: local authentication and same-origin mutation checks; no aggregate money endpoint.
- `/api/checkout`: still unavailable; there is no live checkout path.

## Verification evidence

- 36 automated tests pass, plus the comprehensive real-Atlas integration test, including real Stripe SDK signature verification on synthetic events, timestamp rejection, live-key/live-event rejection, amount/currency/metadata mismatch, duplicate/reordered payment events, missing item snapshots, atomic rollback/retry, legal kitchen transitions/audit, sign-in/session/CSRF/throttling, pause/stale heartbeat, and manual-only availability across midnight, Sunday and DST boundaries.
- Lint and production build pass. The public client bundle was checked against configured Stripe secrets and contains neither. `.dev.vars`, `.kitchen-test-access.local`, and the Worker build's generated `.dev.vars` are ignored by Git; Worker artifacts containing local secrets must not be published.
- Migrations 0003 and 0004 were applied locally only. Those are historical source-database migrations. The verified Atlas copy now supplies runtime storage. Migration 0004 invalidates legacy access-code sessions; it does not create a default account or change any orders.
- Actual account sandbox test: Stripe-hosted Canadian Visa simulation showed $8.99 + $1.17 HST = $10.16. The verified CLI-forwarded event created exactly one paid test ticket. The customer return page showed server confirmation. The ticket subsequently reached `picked_up` and remained stored while leaving the active kitchen queue. No real funds moved.
- Browser checks cover kitchen login view, authenticated connected dashboard, sound enabled state, customer sandbox Checkout and verified return page. Automated authenticated API tests cover the queue and all status controls.

## Remaining release blockers

No public or live release is authorized. Scheduled windows, additions, email references and backup alerts, stock-administration UI/public availability updates, automated reconciliation and missing-listener recovery, restore drills, final payment methods/tax/policy acceptance, production account recovery and retention controls remain unfinished. The 30/90-second presence interval and local credential setup are test implementation choices, not approved production settings. Live keys and live events are rejected regardless of those remaining features.

References: [Stripe-hosted Checkout](https://docs.stripe.com/checkout/quickstart), [API keys](https://docs.stripe.com/keys), [Checkout Session parameters](https://docs.stripe.com/api/checkout/sessions/create), [webhook handling](https://docs.stripe.com/events/manage-webhook-endpoints), [CLI key selection](https://github.com/stripe/stripe-cli/wiki/using-stripe-api-keys), and [MongoDB transactions](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/). Historical D1 batch checks remain part of the migration-source test suite.

Password primitives were checked against [Cloudflare Web Crypto support](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/). Credential versions and session cookies remain server-authoritative.

## Staff history and troubleshooting

Choose **View all order history** below the active queue. Search by order number, name, mobile or email. History includes all saved local test checkout records, including picked-up orders and incomplete payments. Select one to view customer details, saved item/option/price snapshots, subtotal/HST/total, creation/payment-verification/pickup/update times, recorded kitchen status events and saved Stripe attempt references. All displayed dates use America/Toronto, including SQLite UTC timestamps. Payment verification time is distinct from staff acceptance (the Preparing event). Older records show only events actually recorded; missing historical transitions are not fabricated. No revenue analytics, customer export, order deletion or automatic refunds are added.

History reads MongoDB Atlas and is on-demand and does not stop active queue polling/heartbeat/alarm controls. Refresh history to update it; status changes in the history are not polled. It does not contact Stripe to reconcile current state. Unpaid or incomplete records never become active kitchen tickets through history. Atlas data loss cannot be recovered from this view; backup/restore and retention policy remain pre-launch work.

History checks cover unauthenticated/logout rejection, private detail fields, completed and pending records, recorded timeline timestamps, pagination without duplicates on a stable dataset, literal injection-like search, excluded non-test records, read failure and Toronto/DST time formatting.

## Current database runtime

The app has switched to the verified `tmc_sandbox` Atlas database. `GET /api/health` reports `storage: "mongodb"`. Kitchen login, order history, pricing and payment/order persistence all use Atlas. Missing or unavailable Atlas fails closed without a local fallback. Original D1 files remain only as a pre-cutover rollback source; do not switch back after new Atlas writes without reconciliation. See [migration evidence and controls](MONGODB_MIGRATION.md). The owner re-signed in after cutover and both completed test orders were visible in history.

Loyal customer badges appear on active tickets and history from the sixth distinct paid order under the same normalized checkout email. They do not grant discounts or prove identity. The actual Atlas integration test uses isolated temporary collections and simulated payments with real Stripe SDK signature checks, and removes only its own temporary data.
