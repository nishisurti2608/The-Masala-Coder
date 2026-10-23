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

## Step 2: Stitch homepage

Owner request: implement the homepage in `stitch_tmc_pickup_ordering_website (2).zip`, then push to the existing GitHub repository. The export is a visual reference, not approval of its sample prices, claims, scheduling logic, or scripts.

Requirement links: **FR-005** pickup-only presentation; **FR-010 / AC-003** menu browsing and preview selection; **FR-021–023 / NFR-007** checkout remains disabled. Planned timing text follows **FR-031** and does not implement scheduling.

- Match the supplied cream, black, red, and gold layout: sticky navigation, announcement strip, split hero, four featured cards, quick-add side, six category tiles, pickup details, and four-column footer.
- Preserve the entire existing menu block in `src/App.tsx`. Homepage prices and cart selections reference these same items. The hero uses the existing Samosa · 2 pieces price of $3.49, rather than the export's unrelated $5.49 sample.
- Keep TMC branding and existing burger photos. Save the supplied export's samosa and Pav Bhaji image references locally as `samosa-stitch.jpg` and `pav-bhaji-stitch.jpg`; label them as design images. Use Outfit and Plus Jakarta Sans from Google Fonts with local system font fallbacks. No new package dependencies or hosted application resources.
- Connect Home, Pickup Menu, category tiles, phone, directions, featured Add, and Quick Add. Keep one shared preview cart across views. Native dialog keyboard behaviour is retained.
- Omit unconfirmed curbside, Jain, ingredient, dietary, bestseller, and no-wait claims. Omit sample fixed pickup slots and account controls. All ordering language discloses preview status.

Validation: all five automated tests pass, including rendering real homepage components against the actual menu data; lint and production build pass. Byte-for-byte menu comparison passes. Local Chrome checks pass for category navigation (Chinese shows five items), category/search combination (Paneer Chilly), restoring the 43-item menu, and featured/quick-add cart subtotal ($8.99 + $6.49 = $15.48). Checkout stays disabled. Desktop and phone-width visual review completed; phone page has no horizontal overflow, images load, and Visit Us scrolls below the sticky header. Screen-reader acceptance remains pending. No public deployment or payments enabled.

## Step 3: About Us

Owner request: build the About Us page from `stitch_tmc_pickup_ordering_website (3).zip` and push to the existing repository. This is owner-requested informational content supporting pickup-only presentation (**FR-005**) and menu discovery (**FR-010**); it adds no ordering or payment capability. **FR-021–023 / NFR-007** boundaries remain in place.

- Reproduce the reference's introductory heading, story/photo split, three highlights, kitchen panel with three value cards, and dark menu/location call-to-action banner.
- Use existing TMC branding, approved colours, typography, and an existing food photo. The export's kitchen image was a placeholder; do not portray it or an invented restaurant photo as the actual kitchen.
- Use menu-based factual copy; omit unconfirmed Jain, generational heritage, chef experience, curbside, email, and conflicting sample-hours claims.
- Add About Us to header/footer navigation, direct `#about` loading, active link indicators, and page title. Scroll after switching views so links reach their actual target sections. Keep the shared cart and disabled checkout.
- Preserve menu names, prices, and image paths. A separate local change to one menu ID was observed during implementation and is excluded from this page commit without altering the local edit.

Validation: six automated tests pass, including an About component rendering check for preview notices, menu/location/phone links, and removal of sample placeholder/unsupported claims. Lint and production build pass. Chrome desktop and phone-width checks pass: About direct reload, active navigation, CTA menu navigation (43 items), location scroll below the sticky header, shared $8.99 cart across views, disabled checkout, image loading, and no horizontal overflow. No dependency, account, payment, or public deployment changes.

## Next steps and decisions

Next small feature: implement and test pickup-time preview against FR-030–037, with Toronto timezone, Sunday hours, cutoff, midnight, and daylight-saving cases. Resolve the precise last scheduled window and after-midnight interpretation before enabling scheduling at checkout; do not infer these from draft design examples.

Before payment implementation with the real menu, confirm tax treatment (included versus added, applicable rules) and any fees. Before email integration, select the sender/provider and restaurant backup inbox. Addition ready-time rules, data retention, cancellation wording, final menu acceptance, and full-brand-name confirmation remain open for their applicable stages. These do not block this preview-cart step.
