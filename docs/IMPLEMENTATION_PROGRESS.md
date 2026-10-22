# Implementation progress

## Baseline and authorization

Use SRS v1.0 as the requirements baseline. The owner's continuation instruction authorizes small local implementation steps on the existing React/Vite, Worker, and D1 foundation. It confirms Cloudflare Free and visible TMC branding. Architecture v0.1 and the delivery/quality plan v0.1 remain drafts; this log does not approve their proposed details or authorize release.

## Step 1: preview cart usability and arithmetic

Requirement link: **FR-010 / AC-003**, menu selection foundation only; this does not complete modifier, promotion, stock, or administration requirements. Checkout remains blocked under **FR-021–023 and NFR-007**. Unsubmitted preview selections may be reduced or removed; this is separate from the paid-order restrictions in FR-050–052.

- Preserve the supplied menu block, item identifiers, names, categories, prices, and photo paths in `src/App.tsx` exactly.
- Add plus/minus controls in the cart; removing the last quantity removes that preview line.
- Calculate line totals and subtotal in whole cents. Clearly label CAD and before tax. These are browser preview amounts, never future server payment authority.
- Use the browser's native modal dialog for focus isolation, Escape dismissal, and return focus to the opener. Focus the close button initially; allow scrolling long carts and prevent scrolling the page behind the cart.
- Keep visible branding as TMC, including the browser title.
- Add dependency-free tests using Node's test runner. Update the README to describe actual implementation status.

Validation: `npm test` passes all three cart tests; `npm run lint` and `npm run build` pass. A byte-for-byte comparison confirmed the original menu block is unchanged. Local Chrome checks confirm initial focus on Close, plus/minus quantity updates ($2.99 to $5.98 for two Aloo Fat), last-item removal to the empty state, Escape dismissal and return focus to the Cart button, and disabled checkout. Native modal isolation keeps the background page unavailable during cart interaction. Mobile and screen-reader acceptance testing remain pending.

No checkout, Stripe, account, remote database, hosting, or deployment changes are part of this step.

## Next steps and decisions

Next small feature: implement and test pickup-time preview against FR-030–037, with Toronto timezone, Sunday hours, cutoff, midnight, and daylight-saving cases. Resolve the precise last scheduled window and after-midnight interpretation before enabling scheduling at checkout; do not infer these from draft design examples.

Before payment implementation with the real menu, confirm tax treatment (included versus added, applicable rules) and any fees. Before email integration, select the sender/provider and restaurant backup inbox. Addition ready-time rules, data retention, cancellation wording, final menu acceptance, and full-brand-name confirmation remain open for their applicable stages. These do not block this preview-cart step.
