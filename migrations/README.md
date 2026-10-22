# D1 migrations

- `0001_initial_schema.sql` creates the initial TMC menu, settings, order, payment-attempt, webhook-idempotency, admin-session, and dashboard-presence tables.
- All money fields are integer cents. UTC timestamps are ISO-8601 text. Local opening-hour rules are stored separately with the America/Toronto timezone setting.
- Local development database name: `tmc-pickup-ordering`.
- Apply locally with `npm run db:migrate:local`; list local migration state with `npm run db:migrations`.
- The Wrangler config contains a deliberately fake remote D1 UUID. Replace it only after the owner creates/chooses the correct D1 database. Do not apply migrations remotely by accident.
- Never edit an applied migration. Add a new sequential migration file for each later schema change.

The schema is a foundation, not a finished menu configuration. No real menu items, prices, promotions, admin passwords, customer records, or Stripe data are seeded.
