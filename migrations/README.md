# D1 migrations

- `0001_initial_schema.sql` creates the initial TMC menu, settings, order, payment-attempt, webhook-idempotency, admin-session, and dashboard-presence tables.
- `0002_menu_snapshot.sql` seeds the six supplied categories and 43 current storefront items with exact names, IDs, prices in cents, and existing image paths. It contains no invented modifiers or combo components. Reconcile later menu/ID changes with a new migration before using them for checkout.
- `0003_local_payment_test.sql` adds explicit test-order tagging, hashed checkout access/idempotency tokens, and local kitchen sign-in attempt tracking. Existing orders default to non-test and are excluded from the test kitchen queue.
- `0004_kitchen_credentials.sql` adds credential versions to the existing shared account and sessions, invalidates legacy access-code sessions, and clears kitchen presence until a fresh login. No default password is seeded; use `npm run setup:kitchen`.
- `0005_aloo_puff_name.sql` applies the owner's FR-012 correction from Aloo Fat to Aloo Puff. Keeps the existing ID, $2.99 price and historical order lines. Existing Atlas data requires the equivalent menu-document name correction; D1 migrations do not update Atlas.
- `0006_owner_menu_corrections.sql` renames Veg Fried Rice to Veg Schezwan Rice and retires Chinese Bhel while preserving its record for historical orders. For the existing Atlas sandbox, run `node --experimental-strip-types scripts/apply-owner-menu-corrections.mjs`; it applies these two changes transactionally and verifies rice quoting and retired-item rejection. It does not run D1 migrations or alter prices or order records.
- `0007_indo_chinese_category.sql` changes only the category-3 display label to Indo Chinese. Category and item IDs, prices, and historical orders remain unchanged. This is prepared for D1; no database changes were applied for this local UI edit.
- `0008_owner_extras.sql` adds Garlic Chutney ($2.00) and Butter Bun ($1.00) to Extras without modifying existing records. For the configured Atlas sandbox, use `node --experimental-strip-types scripts/apply-owner-extras.mjs`; it checks category/item preconditions, inserts transactionally and verifies authoritative quotes.
- `0009_garlic_chutney_price.sql` changes Garlic Chutney to the revised owner price of $1.49. The equivalent configured Atlas sandbox correction is `node --experimental-strip-types scripts/apply-chutney-price.mjs`; historical order/attempt prices are preserved.
- All money fields are integer cents. UTC timestamps are ISO-8601 text. Local opening-hour rules are stored separately with the America/Toronto timezone setting.
- Local development database name: `tmc-pickup-ordering`.
- Apply locally with `npm run db:migrate:local`; list local migration state with `npm run db:migrations`.
- The Wrangler config contains a deliberately fake remote D1 UUID. Replace it only after the owner creates/chooses the correct D1 database. Do not apply migrations remotely by accident.
- Never edit an applied migration. Add a new sequential migration file for each later schema change.

The schema is a foundation, not a finished ordering system. The menu snapshot supports server-side price estimates; promotions, modifiers, and combo choices still need owner-supplied rules. No admin passwords, customer records, or Stripe data are seeded. Apply locally only until a separate preview/release target is approved.
