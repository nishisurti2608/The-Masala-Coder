# D1 migrations

- `0001_initial_schema.sql` creates the initial TMC menu, settings, order, payment-attempt, webhook-idempotency, admin-session, and dashboard-presence tables.
- `0002_menu_snapshot.sql` seeds the six supplied categories and 43 current storefront items with exact names, IDs, prices in cents, and existing image paths. It contains no invented modifiers or combo components. Reconcile later menu/ID changes with a new migration before using them for checkout.
- All money fields are integer cents. UTC timestamps are ISO-8601 text. Local opening-hour rules are stored separately with the America/Toronto timezone setting.
- Local development database name: `tmc-pickup-ordering`.
- Apply locally with `npm run db:migrate:local`; list local migration state with `npm run db:migrations`.
- The Wrangler config contains a deliberately fake remote D1 UUID. Replace it only after the owner creates/chooses the correct D1 database. Do not apply migrations remotely by accident.
- Never edit an applied migration. Add a new sequential migration file for each later schema change.

The schema is a foundation, not a finished ordering system. The menu snapshot supports server-side price estimates; promotions, modifiers, and combo choices still need owner-supplied rules. No admin passwords, customer records, or Stripe data are seeded. Apply locally only until a separate preview/release target is approved.
