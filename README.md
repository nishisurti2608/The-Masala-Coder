# TMC Pickup Ordering

New pickup-only ordering website for TMC (The Masala Order), Mississauga. This repository currently contains the project scaffold and a temporary branded holding page. Checkout, Stripe, menu management, kitchen orders, and the admin dashboard are **not implemented yet**.

## Approved starting architecture

- React + TypeScript + Vite for the browser app.
- Cloudflare Workers with static assets for the API and website runtime.
- Cloudflare D1 for application data, with local D1 configured for development.
- Stripe-hosted Checkout for online payment; payment integration has not been added yet.
- Initial target is Cloudflare Workers Free + D1 Free. No deployment or paid plan has been configured.

## Requirements source

The current phase documents are in [`docs/`](docs/README.md). Work must remain within the approved MVP requirements. Do not add live checkout or create external resources before its implementation and launch gates are complete.

## Run locally

Requirements: Node.js 22 or newer and npm.

```sh
npm install
npm run dev
```

The holding page calls `GET /api/health` to confirm the local Worker is answering. No customer ordering or payment takes place.

The Worker compatibility date is pinned to `2026-10-19`, which the installed local runtime supports. When updating it, verify that `npm run dev` and `npm run preview` can start with the installed Cloudflare tooling.

After applying the local migration and starting the dev server, verify the scaffold:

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

The `database_id` in `wrangler.jsonc` is a zero UUID placeholder. It is intentionally unusable for remote deployment. After the owner creates the Cloudflare D1 database, replace it with the real ID and update/generate Worker types. Do not apply a migration to a remote database until the owner confirms the target and a recovery point is available.

## Checks

```sh
npm run lint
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
- `main` application features are not started.
- No Cloudflare account has been connected and no service is deployed.
