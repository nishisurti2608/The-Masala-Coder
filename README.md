# TMC Pickup Ordering

Pickup-only ordering website for TMC, Mississauga. The Stitch-inspired homepage includes a food hero, featured menu items, quick-add side, category browsing, and pickup/location details. The full storefront preserves the supplied 43-item menu and prices in `src/App.tsx`, food photos, category filters, search, and a preview cart with quantity controls and a subtotal in Canadian dollars before tax. Visible branding remains **TMC** until the owner confirms the full name.

Payments and order placement are disabled. The cart now has a **Review pickup details** preview: guest name/mobile/email validation and a server-calculated subtotal, 13% HST, and CAD total. Contact details stay only in that form and clear when leaving it; the API receives only menu IDs and quantities. Stripe, order persistence, email, admin controls, kitchen orders, and actual pickup scheduling are **not implemented yet**. The homepage's 30-minute pickup text describes the planned estimate; it does not reserve a pickup time. Home, Pickup Menu, and About Us use hash navigation (`#home`, `#menu`, and `#about`) and share the same preview cart.

## Approved starting architecture

- React + TypeScript + Vite for the browser app.
- Cloudflare Workers with static assets for the API and website runtime.
- Cloudflare D1 for application data, with local D1 configured for development.
- Stripe-hosted Checkout for online payment; payment integration has not been added yet.
- Initial target is Cloudflare Workers Free + D1 Free. No deployment or paid plan has been configured.

## Requirements source

The current phase documents are in [`docs/`](docs/README.md). Work must remain within the approved MVP requirements. Do not add live checkout or create external resources before its implementation and launch gates are complete.

## Run locally

Requirements: Node.js 22.16 or newer and npm (including the built-in SQLite test module).

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. `GET /api/health` checks that the local Worker can query D1. No customer ordering or payment takes place.

The Worker compatibility date is pinned to `2026-10-19`, which the installed local runtime supports. When updating it, verify that `npm run dev` and `npm run preview` can start with the installed Cloudflare tooling.

After applying the local migration and starting the dev server, verify the scaffold (use the port printed by Vite):

```sh
curl --fail http://127.0.0.1:5173/api/health
curl -i -X POST http://127.0.0.1:5173/api/checkout
```

The health check must return HTTP 200 with `status: "ok"`; checkout must return HTTP 404. This smoke check supports SRS NFR-007: the scaffold must not accept payments before safe payment/order processing is implemented.

## Local D1 database

Apply the initial migration to the local database:

```sh
npm run db:migrate:local
npm run db:migrations
```

Apply both schema and menu migrations before using **Check total with HST**. `POST /api/cart/quote` validates quantities and prices against D1, adds the owner-approved 13% HST once on the subtotal (nearest cent, half up), and returns `checkoutEnabled: false`. Missing/inactive/out-of-stock items are rejected, and database failure returns an error without a fallback total. This is a read-only estimate, not permission to pay or confirmation of an order. Technical request limits are 50 distinct item IDs, 99 units per item, and an 8 KiB JSON body.

The `database_id` in `wrangler.jsonc` is a zero UUID placeholder. It is intentionally unusable for remote deployment. After the owner creates the Cloudflare D1 database, replace it with the real ID and update/generate Worker types. Do not apply a migration to a remote database until the owner confirms the target and a recovery point is available.

## Checks

```sh
npm run lint
npm test
npm run build
npm run preview
```

## Deploying

Deployment is intentionally not configured. Do not run `npm run deploy` until the owner has completed account setup, the D1 database binding is configured, the implementation is tested in preview, and production release gates are approved. Do not enable paid services or buy a domain without owner approval.

## Secrets

No secrets are needed for the scaffold. When a provider is added, use local `.dev.vars` for local-only secrets and Cloudflare's secret store for deployed environments. Never put Stripe keys, email credentials, admin passwords, or customer data in source code or Git.

## Repository status

- Project has its own local Git repository.
- GitHub remote: [The-Masala-Coder](https://github.com/nishisurti2608/The-Masala-Coder).
- React + Vite storefront and local Worker/D1 foundation are present.
- Automated tests cover storefront rendering, menu/database parity, HST rounding, forged prices, invalid quantities, stock/availability checks, database failure, guest field validation, and blocked payment/kitchen routes. Node.js 22 may print experimental SQLite and type-stripping notices.
- Local cart keyboard checks and remaining implementation decisions are recorded in [`docs/IMPLEMENTATION_PROGRESS.md`](docs/IMPLEMENTATION_PROGRESS.md).
- Cloudflare Workers Free + D1 Free is the selected starting tier. Public deployment and live payments require separate explicit release approval.
