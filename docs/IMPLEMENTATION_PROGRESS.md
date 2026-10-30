# Implementation progress

## Owner-authorized Git push and public preview refresh — October 30, 2026

Owner explicitly requested pushing the latest project to Git and updating the existing public link, superseding the earlier public-preview freeze for this release. FR-005/010/012 presentation and menu selection now use shared React storefront components in the isolated static preview, including all 44 approved menu items, current photos/category icons, hero rotation, optional extras, flavour/spice choices, Swaminarayan, preparation notes, quantity controls and explicit value upgrades. The generator reads the approved menu snapshot and packages only static browser assets; it does not package the main Worker build or local settings.

FR-021/022/NFR-007 boundaries remain enforced: public selections/notes exist only in browser memory, with no API requests, checkout, payment, kitchen access or database connection. Public cart and tracking screens disclose the preview boundary. No production ordering release, account changes, paid hosting or live Stripe switch is included.

Validation: all 78 unit/regression tests, lint and production build pass. New release tests compare every public item/price against the current catalog, verify referenced photos/icons exist, and reject server endpoints, credential patterns and network clients in the public artifact. Browser verified menu search, samosa without spice selection, Swaminarayan and preparation notes in the $3.49 cart. Desktop and 390px mobile layouts and hamburger navigation passed. Corrected server-rendered text separators for React hydration; fresh reload produced no new browser errors. Published public Site version 5 successfully at https://tmc-menu-client-preview.boldlemon.chatgpt.site (Sites source cc378fda4df255e31243c92abe591a3d09120e50; app source 75479886ca1d6b636874bda07976ee97f3e68db5). Deployment reported succeeded and the live browser confirmed the refreshed storefront. Existing public audience retained; no checkout, account or paid service changes.

## Choose a flavour for every additional Pop

Owner reported that increasing Pop quantity in the cart reused the first flavour. Routed the cart Pop plus control through the existing flavour dialog instead of incrementing that selected line directly (FR-010 options). Added a visible Add another flavour action; both actions respect kitchen readiness. Choosing the same flavour increases that line; choosing a different flavour creates its own line. Menu-level adds already use the same selector. Pricing and server validation are unchanged. Public preview remains frozen.

## Standard puff/samosa preparation, Swaminarayan and kitchen instructions

Owner clarified that puff and samosa items must not have spice options, requested highlighted Swaminarayan options for samosa/Dabeli, and special instructions visible to kitchen staff. These refine FR-010/012 options and FR-040/042 kitchen presentation. Removed spice selection for all four puff SKUs and the three samosa dishes. Swaminarayan is a free optional preparation flag on samosa/Dabeli SKUs, highlighted in the menu, item dialog, cart, paid kitchen card and order history. No ingredient or allergen promises were inferred.

Every item's configuration dialog now supports optional instructions up to 300 characters, applying to that main item. Dietary flags and notes are encoded safely into distinct cart selections, included in server-validated quote/checkout identity, saved before payment and copied to kitchen-visible lines only after verified payment. Server rejects unsupported dietary flags, forbidden spice options, invalid/control-character/oversized notes and duplicate normalized selections. Plain text is escaped when displayed. Instructions remain out of Stripe product names; kitchen and history display them prominently. Pair/combo upgrades retain both dietary choice and notes. Prices and past orders unchanged; public Site remains frozen.

Validation: 75 unit/regression tests, lint and production build pass, plus the isolated real Atlas integration test proving instructions persist through verified payment. Added dietary eligibility, no-spice rendering/server rejection, delimiter-safe cart roundtrip, upgrade retention, text bounds, safe kitchen rendering and paid-snapshot tests. Browser verified samosa has no spice selector, Swaminarayan is highlighted, and a preparation note plus dietary badge appear in cart at the unchanged $3.49 price. No browser payment submitted or publication performed.

## Screenshot-style optional groups before adding food

Owner supplied the missing customization screenshot as the reference for the preceding menu-options request. Following FR-010/012 and the owner's explicit confirmation to retain existing prices, added grouped optional selections in the item dialog: Extra (Amul Cheese, existing Extra Cheese SKU $1.99), Preparation Addition (Butter Bun $1.00), Garlic Chutney $1.49 for Pav Bhaji/Pulao, and Recommended Beverages (up to three distinct choices, including all Pop flavours). Screenshot prices do not override the previously confirmed catalog. Each food extra group permits one selection. Nothing optional is preselected.

The button displays the combined pre-tax total and adds the main item plus selected separately priced extras/drinks in one cart update. Food extras inherit the chosen spice; Pop retains its selected flavour. These remain ordinary catalog lines, priced by the existing authoritative server, and recommendations do not impose a per-order beverage cap. The existing value-upgrade flow remains available afterward. Public preview remains frozen; no storage, pricing, deployment or Git push changes in this step.

Validation: all 71 tests, lint and build pass. Added group-limit, exact-cent combined-cart and rendered default-state/price regression tests. Local browser confirmed three beverage selections disable remaining unchecked choices, the displayed $18.44 combined amount, and seven items added together while the menu displays its quantity.

## Local cart quantities, choices and value suggestions

Owner requested Garlic Chutney at $1.49, a new empty-cart icon, Add to cart wording, quantities directly on menu cards, two-piece value offers, a Pav Bhaji/Pulao combo suggestion with drinks/chutney, Pop flavours and spice choices. Owner confirmed existing bundle prices and spice choices for all food items. These implement FR-010/012 item options and combos while preserving FR-013/014 availability and FR-021/022/NFR-007 server-authoritative pricing/payment boundaries.

Garlic Chutney is $1.49 in the UI and the configured Atlas sandbox, verified by a server quote; D1 migration 0009 is prepared. Menu quantity controls combine variant counts and permit removal while offline. Adding food asks for Mild, Spicy or Extra Indian Spicy; Pop asks for Diet Coke, Fanta or Coke Classic. Different choices remain separate cart lines and carry through quotes, pending attempts, Stripe test descriptions and verified kitchen tickets. Server allowlists choices, rejects invalid flavours and repeated item/choice combinations, and derives all prices from storage. Existing legacy food selections without spice remain compatible; the current UI always asks. Pop requires a flavour.

After adding one Dabeli/Vada Pav, an explicit upgrade replaces just that single with the $6.99 two-piece SKU: +$3.00, saving $0.99 over two singles. Pav Bhaji offers the $12.99 combo: +$5.50, saving $2.49 over separate Pav Bhaji/Pulao. Spice is retained on upgrades. Chutney and Pop/Thums Up/Chai/Water are individually priced add-ons. Upgrading the meal keeps add-on suggestions available. No bundle discount is invented and no selection upgrades automatically. Public Site remains frozen; no deployment or Git push.

Validation: 68 unit/regression tests pass, plus the real Atlas sandbox integration test with spice options preserved after verified payment. Lint and production build pass. Desktop browser verified spice selection, the $6.99 pair upgrade and in-menu count, meal upgrade with retained add-on choices, three Pop flavours and the new empty-cart icon. Mobile cart inspection confirmed photos, Fanta, saved spice labels and a $21.47 subtotal. Test cart cleared; no browser checkout/payment submitted.

## Owner Extras additions with supplied photos

Added Garlic Chutney ($2.00) and Butter Bun ($1.00) under Extras, as explicitly requested (FR-010/012). Optimized the two owner-supplied square PNGs to WebP and mapped their photos for menu/cart display. Added repeatable D1 migration 0008 and a guarded, transaction-based Atlas sandbox insertion script. Existing menu prices and historical orders are preserved; the public preview remains frozen at its existing 42-item snapshot.

Validation: all 62 tests, lint and build pass. Added server-quote coverage for both prices, quantities, tax and rejection of forged browser prices; photo coverage now checks all 44 menu items. Applied the two additions to the configured Atlas sandbox and verified a $3.00 subtotal / $3.39 taxed quote; inspected both supplied photos in the local Extras menu. D1 migration 0008 is prepared, not applied.

## Pickup detail underlines removed

Owner requested removing the green underlines below the three homepage pickup details. Removed their bottom borders while retaining bold text, icons and transparent backgrounds (FR-005 presentation). Local only; public preview remains frozen.

## Remaining owner category SVGs and smaller burger icon

Mapped chinese.svg, combo.svg, Drinks.svg and Extras.svg from the owner ZIP to their corresponding categories (FR-010 presentation). Removed their standalone dark background images, cropped excess space and matched existing transparent icon tiles. Reduced only the burger artwork to 60×46px, retaining consistent tile spacing. All current category icons are owner-supplied; removed obsolete Flaticon attribution. Updated homepage path coverage for all six SVGs. Local only; public preview remains frozen.

## Owner-supplied Burgers & fries SVG

Used burger_fries.svg for the Burgers & fries category (FR-010 presentation), removing the separate background image and cropping the viewBox to its existing artwork bounds. Matches the transparent, larger 72×56px Snacks icon styling. Updated asset source metadata and homepage asset regression assertion. Local only; public preview remains frozen.

## Transparent larger Snacks SVG

Owner supplied Pop.svg, whose artwork depicts snacks. Removed its standalone full-canvas raster background, tightened the SVG viewBox to the food artwork and displayed it at 72×56px in a transparent 80×64px tile. This local FR-010 presentation refinement preserves the other category icons and public preview freeze. Updated the existing asset-path assertion.

## Owner-supplied Snacks icon

Replaced the local Snacks category asset with the owner-supplied Indian_snacks.png, preserving its original artwork and the existing category link (FR-010 presentation). Updated icon source records and attribution for the remaining Flaticon assets. Public preview remains frozen.

## Local hero sizing and emphasis

Owner requested the homepage Browse Pickup Menu CTA in #afbd76, more prominent pickup details without white tiles, a shorter hero slider, and removal of its pause button. This refines FR-005/010 storefront presentation. Scoped the CTA colour to the hero, increased detail text/icon emphasis with green underline accents and transparent backgrounds, and capped photo display height at 300px desktop / 260px mobile while containing the complete square photos. Automatic rotation retains hover/focus, reduced-motion and background-tab guards; manual previous/next controls remain. Updated the homepage regression assertion for the removed pause button. Public preview remains frozen. Validation: lint, build and all 61 tests pass. Visually inspected desktop and 390px mobile layouts.

## Public preview frozen; local photo background correction

Owner explicitly instructed that the client review is complete and no further changes may be made to the public link. All subsequent work is local-only unless the owner explicitly authorizes publication again. Do not run Sites publishing or alter public access in response to routine website edits.

Owner requested removing #afbd76 behind the hero photos and restoring the previous black photo background. Updated only the local app CSS, with white descriptive text and gold active controls for contrast; retain the slider, cart actions, mobile menu and samosa description. Do not regenerate or publish the static client preview for this correction.

## Local homepage refinements and approved guest review

Owner requested automatic hero rotation, an oval #afbd76 photo badge, mobile controls in logo/pickup/delivery/cart/menu order, removal of delivery arrows and Add a Side, Indo Chinese category naming, Flaticon category icons, testimonials and cart photos. These changes support FR-005/010/012/014 presentation and item selection. The public preview remains frozen; its assets were not regenerated or published for this work.

Slider advances every five seconds, with pause/play, hover/focus pause and reduced-motion/background-tab guards. Cart photos use the existing menu-photo mapping and retain readiness checks and integer-cent totals. Locally hosted category icons include author attribution and source records. Kinnari’s supplied review is explicitly approved by the owner; the other two cards remain clearly labelled review placeholders. Prepared migration 0007 changes only the stored category label; it has not been applied to a database.

Validation: all 61 tests pass; lint and production build pass. Added rotation/cleanup and cart-photo tests, and updated migration and homepage assertions. Browser inspected desktop and 390px mobile layouts, observed automatic Samosa-to-Vada Pav advancement, verified hamburger links and cart photo/subtotal, then cleared the test cart. No checkout, payment, order, public deployment or Git push performed.

## Mobile navigation, street-food slider and review cart

Owner requested removal of the menu-preview banner and hero disclaimer, a mobile hamburger menu, #afbd76 hero background, a Samosa/Vada Pav/Pav Bhaji slider with photo-to-cart actions, the supplied samosa description, and removal of Browse Categories. These presentation and selection changes implement FR-010 and preserve FR-014, FR-021/022 and NFR-007. The owner's explicit color request applies to the hero panel. Retain the original supplied food photos and prices. Normalize the supplied chutney ingredient spelling to “tamarind and dates.”

The shared header exposes a mobile menu toggle with expanded state and navigation controls. The hero has manual previous/next and individually labelled slide buttons, descriptive text and clickable food photos. Main app photo buttons use the existing server-readiness guard. The isolated public Site has a browser-only review cart using the same integer-cent quantity/subtotal helpers; it does not call an API, start checkout, take payment or create a kitchen order. Its cart dialog states this boundary. Removed the public preview banner and redundant hero fine print while keeping checkout availability explicit in the cart and tracking screens.

Validation: lint, build and all 59 tests pass. Updated regression assertions cover removed banner/CTA text, three slide item IDs, initial mobile-menu state and all disabled hero/featured buttons when main-app ordering is closed. Mobile browser confirmed hamburger expansion/collapse, Samosa → Vada Pav → Pav Bhaji switching, all three photo additions, $14.97 subtotal and quantity increase to $18.96. No payment, storage, order status or deployment-audience changes.

Published Site version 4 successfully, source commit b36370251d792877e4c4ee347eab2fe44b3a869d. Live browser confirmed the new green hero slider and absence of the homepage preview banner; the public cart starts empty. Desktop and mobile layouts were visually inspected.

## Delivery-service logo icons

Owner requested logo icons for the existing external delivery links. Add locally hosted DoorDash, Uber Eats and Skip assets from official provider pages, recording sources in public/images/delivery/README.md. Preserve provider colors/proportions and use a white icon tile for legibility in the black dropdown. Keep the visible service names and exact owner-supplied restaurant URLs. Images are decorative to avoid duplicate accessible names; explicit dimensions avoid layout shifts. The preview generator copies the three assets into the isolated static Site. No payment, database or delivery integration changes. Lint, build and all 59 tests pass, including header logo-path assertions. Inspected source assets and extracted the Uber Eats primary app icon from the official co-marketing reference sheet.

## Header navigation and external delivery links — October 24, 2026

Owner requested removal of the header pickup badge and the location/delivery/ASAP strip; navigation labels Home, Menu, About Us, Track Order, Visit Us; and an Order Delivery button. This explicitly extends FR-005 storefront presentation with external delivery referrals. It does not add restaurant delivery handling or third-party order aggregation to MVP scope. Shared StorefrontHeader renders both the local React app and public client preview. The accessible delivery disclosure links to the three exact restaurant listings supplied by the owner, opens links in separate tabs and does not submit orders or transmit app data. Removed search tracking parameters from supplied URLs.

Public preview now renders the existing Home and About content with hash navigation. Track Order is an explicit preview-unavailable notice, with phone help and guidance to use the delivery service for delivery tracking. Existing local authenticated tracking and payment verification remain unchanged. Added a repeatable client-preview generator and tests for exact navigation, direct delivery URLs, removal of pickup strip/badge, public route sections, 42 menu cards and absence of checkout/kitchen APIs or credentials. Lint, build and all 59 tests pass. Local browser confirmed the delivery dropdown and Home/Menu/About/Track navigation.

Published public Site version 2 successfully at https://tmc-menu-client-preview.boldlemon.chatgpt.site, source commit 33733510f3901b780b9af729b252556bcee1370a. Production deployment reported succeeded. The follow-up browser handoff timed out; local browser QA passed before publication. No audience, payment or database changes.

## Missing photos and owner menu corrections — October 24, 2026

Owner supplied ten missing photos and explicitly renamed Veg Fried Rice to Veg Schezwan Rice and removed Chinese Bhel (FR-010/012/013). Imported the matching original PNGs from Downloads/TMC_Photos as optimized square WebP assets for Aloo Puff, Amul Cheese Puff, single Dabeli, Chole Rice, Pop, chutney, extra cheese, garlic naan, kulcha and extra naan. Assigned the previously imported Schezwan Rice photo to the existing fried-rice ID. Every one of the 42 current menu items now has a photo; no prices or IDs changed. Updated About copy and removed Chinese Bhel from the storefront.

Added D1 migration 0006 to rename rice and mark Chinese Bhel inactive while retaining its row for historical order references. Migration-to-Atlas validation now compares the active menu while retaining inactive historical records. Added an idempotent, sandbox-only MongoDB correction script with transaction preconditions and post-update quote checks. Applied it to the configured Atlas sandbox: rice quotes use the corrected name and Chinese Bhel returns 409. No order records or prices were modified.

Validation: lint, production build and all 57 tests pass. Tests compare the 42-item active storefront with migrated storage, reject retired-item quotes, preserve rice ID/price, and verify all 49 photo assets and complete 42-item photo coverage. Inspected the ten optimized photos together against the supplied images. No deployment or live payment changes.

## Uploaded logo and black storefront header — October 24, 2026

Owner requested the supplied logo and a black header, consistent with SRS Section 3 TMC branding and palette. Trim surrounding black padding from the existing uploaded logo into a compact 360 × 210 WebP asset; preserve the mark and original file. Replace the text approximation with an accessible logo/home link. Use a black header, white navigation, gold active/hover/focus treatments and pickup/cart accents. Wrap navigation below the controls at narrower widths and adjust anchor scroll clearance. No ordering, menu, payment or account behavior changes.

Validation: lint, build and all 56 tests pass. Desktop browser confirmed the logo decoded at 360 pixels and the header computed to pure black; active menu link and cart are visible. Narrow viewport automation timed out, including its reset request, so mobile visual verification remains unconfirmed. This presentation-only change adds no behavioral tests.

## Square photo layout — October 24, 2026

Owner requested layout adjustment for 1080 × 1080 source photos (FR-010/012 presentation). Use a responsive 1:1 aspect ratio for menu, featured, hero and About photos; remove fixed rectangular heights at desktop and mobile breakpoints. Keep images fully visible, remove featured hover zoom, and move top labels to the right so they do not cover the supplied logo. Photo files, menu data and pricing are unchanged. Browser measurements confirm equal width/height for menu, hero and featured frames. Lint, production build and all 55 existing tests pass; this CSS-only change adds no behavioral tests.

## Owner photo archive — October 24, 2026

Owner supplied Downloads/TMC_Photos.zip for the menu photo update (FR-010/012). Inspected all 39 images, excluded macOS metadata, and converted them to WebP at up to 1000 pixels without cropping. Original ZIP remains unchanged. Optimized assets total 3,844,046 bytes compared with approximately 407 MB of archive contents. Source-to-asset and item assignments are recorded in public/images/menu/manifest.json.

Matched 31 existing menu entries, including separate Vada Pav portions; supplied photos override historical photo paths without changing menu literals, IDs, names, prices or database snapshots. Homepage samosa/featured images and About page now use supplied photos. Contain images against black backgrounds so full food portions remain visible.

Preserved eight unassigned assets: Cheese Vada Pav, Chinese Combo, Coke, Diet Coke, Fanta, Cheese Butter Masala with Rice, logo and Schezwan Rice. They do not establish new items, drink options or prices; no exact existing entries match them. Other unmatched current items retain placeholders rather than a different dish or portion photo.

Validation: lint, production build and all 55 tests pass. Tests verify all assets are WebP under 250 KB, all 31 assignments reference existing menu IDs without modifying item data, separate portions, legacy photo replacement and homepage/About render paths. All 39 files decode successfully. Browser confirmed the seven burger/fries cards use the supplied images without cropping; restored the complete 43-item menu. No database writes, checkout changes, deployment or release actions.

## Baseline and authorization

### Menu presentation repair — October 24, 2026

For the owner's request to fix issues and use uploaded menu images, link local presentation repairs to FR-010/012. Share the existing owner-supplied Vada Pav and Hakka Noodles photo mapping between menu and homepage. Preserve item IDs, names, prices and server snapshots. Handle absent featured, samosa and side items and newly supplied categories without crashing the homepage or inventing prices. Add regression coverage for changed/empty menus and photo asset paths. Updated menu-content images have not been attached to this conversation; transcribing further menu changes requires those source images.

Validation: lint, production build and all 54 automated tests pass. Build logging was directed to /tmp to avoid the sandbox restriction on the default Wrangler log directory. No database writes, deployment or live payment changes.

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

## Step 4: ordering foundation and checkout review

Owner asked to proceed with ordering and confirmed: add **13% Ontario HST to all listed menu prices at checkout**. The owner has no Stripe account yet. This authorizes local implementation, not live payment or deployment.

Requirement links: **FR-001/002** guest details; **FR-005** pickup only; **FR-010/012/013** stored menu and availability validation; **FR-021–023, NFR-002/003/007** no browser-authorized payment/order, no unsafe pricing fallback, no card or contact persistence in this step. These are partial foundations, not completed acceptance criteria.

- Add local menu migration `0002_menu_snapshot.sql` with all six categories and 43 supplied items. Prices, names, and existing photo paths are unchanged. The snapshot includes the current local `aloo-puff` internal ID to stay aligned with the owner's existing local edit; no menu name or price was changed. This must stay aligned if the work is later committed/pushed.
- Add read-only `POST /api/cart/quote`: accept item IDs and integer quantities; calculate solely from D1 prices; reject missing/inactive/out-of-stock items, inactive categories, duplicate IDs, invalid quantities, and malformed/oversized JSON. Prepared bindings are used for all item IDs.
- Return integer subtotal, 13% HST rounded once per subtotal to the nearest cent (half up), and CAD total. Browser prices/taxes/totals are ignored. Every successful quote explicitly reports `checkoutEnabled: false`. Responses are not cached. Database errors return 503 with no total or internal error details.
- Add the cart's guest checkout review form. Validate required name, mobile, and email. Only item IDs and quantities are sent to the quote endpoint; guest details remain in the temporary form and clear on back/close, including Escape. Show the database-calculated HST breakdown. Payment stays disabled even after a successful quote.
- Do not create pending or confirmed orders, Stripe sessions, kitchen tickets, or customer emails. Quote availability does not claim the kitchen is connected, ordering is open, or a pickup window is reserved; those gates are still required before checkout.

Validation: 15 automated tests pass. These include actual SQLite execution of both migrations and a menu-parity comparison, forged browser prices, half-cent tax rounding, stock/inactive checks, corrupt/unavailable storage, request bounds, guest validation, and unavailable checkout/webhook/kitchen routes. Lint and production build pass. Migration applied to **local D1 only**. Actual local Cloudflare quote confirmed $15.48 subtotal + $2.01 HST = $17.49. Desktop/phone browser review confirmed required fields, successful quote, cleared form details, and no horizontal overflow. No payment/order/customer rows were created in integration tests.

Platform verification: [D1 prepared statements](https://developers.cloudflare.com/d1/worker-api/prepared-statements/), [migrations](https://developers.cloudflare.com/d1/reference/migrations/), and [local development](https://developers.cloudflare.com/d1/best-practices/local-development/). Stripe setup should follow [Stripe testing guidance](https://docs.stripe.com/testing); no credentials are required or stored by this step.

## Step 5: local Stripe sandbox and kitchen dashboard

Owner confirmed Stripe account setup and authorized proceeding with a test environment and kitchen dashboard. The sandbox secret was entered through the hidden setup prompt; the CLI signing secret is saved locally with redaction. No secrets or access codes are in source control or the client bundle.

Implemented local-only sandbox Checkout, durable pending storage, request idempotency, raw-body Stripe SDK signature checks, independent session verification, atomic paid-ticket creation, minimal token-protected customer status, and an authenticated kitchen queue with audited statuses, sound/visual alerts, and test checkout pause/heartbeat controls. Live keys/events and non-loopback access are rejected. The public production checkout route remains unavailable. The exact menu and 13% HST rule are retained.

Requirement links and detailed evidence are in [Local Stripe test environment](STRIPE_TEST_ENVIRONMENT.md). All 24 tests, lint and build pass. An actual $10.16 sandbox card simulation created one verified test ticket; it reached Picked up and remains retained. No real funds or public deployment. Scheduling, email, paid additions, stock UI and full operational recovery are not implemented by this step.

## Step 6: shared kitchen username/password login

Owner explicitly requested kitchen login authentication. Implements the account controls for **FR-040/043, NFR-003, AC-005/007**; it does not complete the remaining dashboard/recovery acceptance criteria.

- Owner requested a five-character minimum for local testing. Setup, login validation and the browser form accept 5–128 characters; hashing, throttling and session controls are retained. Public-release password policy still requires review. Boundary tests reject four characters and exercise five-character authenticated kitchen sessions.
- Replace temporary access-code login with one shared username/password account in the existing D1 credentials table. Passwords are salted PBKDF2-SHA-256 hashes; no plaintext password is saved. Use `npm run setup:kitchen` locally to choose or reset credentials with hidden password/confirmation prompts, without changing Stripe settings.
- Add migration 0004 for credential versions. Expired sessions, old access-code sessions and sessions issued before a password reset cannot access the dashboard or renew kitchen presence. Setup clears kitchen presence; a fresh authenticated connection is required.
- Preserve HTTP-only, SameSite Strict, eight-hour sessions, same-origin write checks and loopback-only testing. Rate-limit admission is an atomic database statement. No browser-side secrets or public registration/reset endpoint. No dependencies or menu/payment behavior changes in this step.
- Verification: all 26 automated tests, lint and build pass. Tests include salted hashes, malformed work factors, wrong username/password, throttling, session expiry/revocation, logout, CSRF and failed session storage. Migration applied only to local D1. Owner chooses the actual password privately; no default login is invented.

Production HTTPS cookie settings, password work-factor/Cloudflare CPU-budget review, credential recovery and operational security review remain release work. The local setup command is not a public password-reset mechanism.

## Remaining ordering work

The local sandbox and initial kitchen flow now work. Before real ordering: complete scheduled pickup, paid additions, stock administration/public availability, email and backup alerts, production authentication, reconciliation and restore drills. The test-only local credentials and connectivity interval do not approve production settings. Keep all real payments and public deployment disabled until explicit release approval.

Implement and test pickup-time rules against FR-030–037, with Toronto timezone, Sunday hours, cutoff, midnight, and daylight-saving cases. Resolve the precise last scheduled window and after-midnight interpretation before enabling scheduling at checkout; do not infer these from draft design examples.

Tax direction is now confirmed as 13% added to all listed menu prices; do not infer additional fees. Before email integration, select the sender/provider and restaurant backup inbox. Addition ready-time rules, data retention, cancellation wording, final menu acceptance, and full-brand-name confirmation remain open for their applicable stages.

## Step 7: kitchen alarm until order acceptance

Owner requested a more urgent, persistent restaurant-style alarm and clarified that it must continue until the order is accepted. Requirement **FR-043/044/045 / AC-005**: a bright eight-note high/low pattern repeats every two seconds while any server-returned paid ticket has status New. **Accept order & start preparing** uses the existing authenticated, audited New → Preparing transition. Sound stops only after a refreshed server queue confirms no New tickets remain; failed acceptance or another waiting New ticket keeps it active. There is no separate dismiss/acknowledge control. Existing Preparing/Ready tickets do not trigger the new-order alarm, including after reload.

Enable alarm once per page session to allow browser audio. Test alarm plays one burst when there are no waiting New tickets; it never interrupts an active order alarm. Empty queue, sign-out, expired sign-in and leaving the dashboard stop the alarm. Visual alerts remain when audio is disabled/blocked. No menu, pricing, or payment-verification changes. Paid additions are not implemented yet.

Validation: all 29 tests, lint and build pass. Tests cover repeated audio, immediate stop, duplicate start, resource disposal, multiple New tickets, failed acceptance retaining the same queue, and new arrivals after acceptance. Browser confirmed a connected dashboard, one waiting New test ticket, its acceptance button, and no dismiss control; that ticket was left for the owner to accept. Browser throttling, muted audio, or a sleeping laptop can prevent sound; backup email remains separate release work.

## Step 8: staff order history and investigation

Owner explicitly requested past orders and customer/time details for troubleshooting. This read-only operational extension supports **FR-040/041/043, NFR-003/006, AC-005/007**; it does not claim full backup/recovery acceptance. Existing approved payment and order state boundaries are retained.

- Add staff-session-protected local history list/detail APIs. Search order reference, name, phone or email; paginate 25 records at a time, newest first. Include all saved test checkouts and completed tickets, with incomplete/unpaid states clearly identified outside the active paid queue. Exclude non-test data. Bind all inputs and return only named fields; no credentials or checkout tokens. Responses are no-store.
- Add an on-demand history section below the active kitchen queue. Details include customer name/mobile/email, item and price snapshots/options, subtotal/HST/total, checkout/payment/pickup/update times, saved kitchen status timeline and saved Stripe payment/Checkout references. Display Toronto dates consistently for ISO and SQLite UTC timestamps. Payment verification is labelled separately from staff acceptance. No invented missing historical events.
- Preserve active queue polling and alarm behavior while history is open. History cannot accept orders, delete records, trigger payment, issue refunds or display aggregate revenue. No migrations, dependency changes, external services or release actions are needed. Local retention/backup/restore remain launch decisions/work; history is not a backup or live Stripe reconciliation.

Validation: all 32 tests, lint and build pass. API tests verify session protection, contact/details, picked-up retention, pending snapshot separation, pagination, literal searches, excluded non-test data, logout and storage failure. Time tests cover SQLite/ISO equivalence and Toronto DST. Browser confirmed authenticated history, picked-up records, detail/timeline display, and exact order-number search. Existing owner test tickets were not modified.

## Step 9: owner-selected MongoDB target and loyal customer label

Owner selected MongoDB Atlas instead of D1 for shared application storage and created a free cluster. This explicitly updates the prior technology choice while preserving SRS payment/order safety requirements. [MongoDB transition](MONGODB_MIGRATION.md) records the decision, actual runtime status and required migration/rollback checks. No cluster password is accepted through chat.

Add the official MongoDB driver and hidden `setup:mongodb` / `mongodb:check` commands: validate an encrypted Atlas URI, URL-encode a separately prompted database password, verify connectivity, then save credentials only in ignored restricted `.dev.vars` while preserving Stripe settings. No application records are migrated or storage switched by this command. Current app remains local D1 pending connection and complete repository migration; no MongoDB persistence is claimed yet.

Add owner-requested loyalty metadata and badges to active tickets and history. Count six or more distinct paid orders by normalized checkout email; exclude pending/refunded and non-test records, never count payment retries/additions as extra orders. Staff-only informational label; no account or discount. Tests exercise the five/six boundary, case/whitespace, different names/emails, unpaid/refunded records, environment separation and duplicate events. Configuration tests reject non-Atlas endpoints, missing credentials and unsafe TLS options.

## Step 10: verified MongoDB Atlas cutover

Completes the storage transition described in Step 9. Implement native MongoDB handlers for menu quotes, kitchen login/sessions/throttling, heartbeat, guarded status transitions, pause, active queue, history, pending checkout, token-protected customer status and verified payment processing. Preserve existing validation, exact menu, 13% HST, loopback/sandbox gates and server-authoritative payment checks. MongoDB transactions and unique indexes protect pending storage, paid state/ticket/event persistence, sessions and audited status changes. Missing/unavailable MongoDB fails closed; the default provider is MongoDB and no automatic D1 fallback occurs. D1 is retained only for explicit historical tests and the untouched pre-cutover recovery source.

The owner configured Atlas credentials through the hidden prompt. Real Atlas tests passed with synthetic data in temporary prefixed collections: login/CSRF/throttling, pending invisibility, SDK signature/live/mismatch rejection, transaction rollback after writes, duplicate concurrent webhooks, status/audit guards, history/privacy/search/pagination, credential rotation, logout and the six-order loyalty rule. Temporary test collections were removed. A Vite/Worker Punycode CommonJS compatibility issue was diagnosed and fixed in project bundling configuration without editing vendor files.

The guarded migration froze API writes and verified each source/target collection plus an unchanged source fingerprint. It preserved 43 menu items, six categories, two test orders, four confirmed lines, two payment attempts, four attempt lines, two processed events, seven status events, settings/hours, access tokens and the shared kitchen password hash. Source sessions and heartbeat were intentionally omitted. A real Atlas transaction rollback probe passed. The actual Cloudflare Worker verified Atlas connectivity before switching `STORAGE_PROVIDER` to MongoDB, then verified health again. Original local files were preserved and are no longer updated.

Validation: 36 automated tests, the comprehensive actual-Atlas integration test, lint and build pass. Runtime health reports MongoDB; browser/owner confirmed fresh sign-in, Connected status and both retained picked-up orders in history. The loyalty badge is tested at the five/six boundary without manufacturing paid orders in the owner's queue. No public deployment, paid plan, live Stripe mode, domain purchase or real payment was enabled. See [MongoDB transition](MONGODB_MIGRATION.md) for backup, security, operational and remaining release gates.

## Step 11: kitchen workspace, customer tracker and queued email tests

Owner requested a sidebar dashboard, customer status tracker and email notifications, then created a free Resend account. This slice supports **FR-003/004, FR-040–045, NFR-002/003/007, AC-001/002/005/007**. Preparing/Ready customer emails and visual tracking are explicit owner-requested extensions. The SRS baseline is unchanged. Visible brand remains TMC and all menu items/prices are preserved.

The authenticated workspace now has Overview, Live orders, Order history, Customer emails and Kitchen settings. Workload counters and filters cover New/Preparing/Ready; history links open the complete saved order details. Existing session protection, presence polling, pause/resume and repeating alarms remain mounted across views. No aggregate revenue analytics were added.

The customer tracker polls saved server state every five seconds. Payment verification maps to Order accepted, staff Preparing/Ready transitions advance it, and Picked up completes it. Pending/unverified payments cannot show accepted progress. Network failures retain the last confirmed state with a stale warning. Changing a tracking token clears displayed data from the previous order and aborts obsolete requests. Public lookup requires both order reference and normalized checkout email; tokens are random, hashed at rest and expire in eight hours. The sandbox uses a shared ten-lookups/15-minute throttle and does not return contact information. Production rate limiting and access controls need further review before release.

Accepted/Preparing/Ready email jobs are stored atomically with the corresponding verified payment/status writes. Stable event IDs prevent duplicates and a transaction failure rolls back the email job too. The dispatcher leases one job, freezes its provider payload, uses Resend idempotency keys, retries uncertain outcomes within a conservative 23-hour window and flags older uncertain submissions for review. Permanent provider rejection remains visible. Provider acceptance is labelled Submitted, never Delivered. Resend setup uses a hidden key prompt and submits one connection test to the owner's Resend account email; all sandbox jobs are routed exclusively to that configured address. Until setup completes the dashboard remains preview-only. No automatic historical backfill, real customer sending, paid plan, domain purchase or public release.

Validation: lint, 38 unit/behavior tests and the real Atlas integration check pass. Atlas check covers atomic email rollback, duplicate verified payments, exactly three status email events, authenticated email listing, wrong-email tracking rejection, expiry, throttling, private-data minimization, uncertain provider retry with identical payload/key, concurrent claims and expired retry review. Provider calls are simulated in this integration test; actual inbox delivery awaits owner setup confirmation. Runtime collections/indexes were prepared without changing existing orders. Browser confirmed sidebar workspace, live workload and preview-only email panel. Original orders were left unchanged.

Remaining: actual free sender setup/inbox check, verified business sender for customer email, delivery/bounce webhooks, unattended queue draining and disconnected-kitchen backup alert (FR-046), plus all previously recorded ordering/production release gates. Customer tracker is polling, not push messaging. Email queue/history are not database backups.

References checked: [Cloudflare waitUntil](https://developers.cloudflare.com/workers/runtime-apis/context/#waituntil), [Resend send API](https://resend.com/docs/api-reference/emails/send-email), [Resend 24-hour idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys). Background email work uses the request context and closes its request-scoped MongoDB client after completion.

### Email setup diagnosis follow-up

Owner reported the generic setup failure. No Resend key, recipient or enabled email mode had been saved. Credential-free Node HTTPS and curl checks from this computer both timed out reaching api.resend.com; this indicates a connectivity problem during verification, without proving the original setup failure had the same cause. No setup email was sent by these checks.

For FR-003/NFR-003, replace the catch-all failure with safe diagnoses for DNS, timeout, TLS verification, rejected credentials/permissions, rate limiting, unverified provider replies and failure to save after acceptance. Never print raw provider bodies or arbitrary exception messages. Keep certificate validation enabled and save credentials only after a valid provider acceptance. Add injected-provider tests for each failure and success path, fixed setup idempotency key and no settings write on unverified responses. Lint and all 40 tests pass; email remains unconfigured pending the owner's successful local setup and inbox check.

### Resend-specific connectivity follow-up

Owner confirmed general internet connectivity. Credential-free comparisons show Stripe API returning HTTP 404 while Resend API/site requests time out. DNS results were inconsistent: the OS cache eventually returned public addresses, but direct DNS queries timed out; HTTPS probes using observed addresses also timed out. Chrome reported ERR_BLOCKED_BY_CLIENT for the API page. These observations establish a Resend-specific access failure without identifying the responsible network/browser component. Automatic proxy discovery is enabled, but its configured WPAD hostname could not be resolved; this alone does not establish proxy causation. No system/proxy/DNS/security settings were changed, and no email or key was sent by these probes. Asked owner to compare a direct API-page visit.

Official Resend API documentation additionally requires a User-Agent header. Add TMC-Sandbox/0.0.0 explicitly to setup and Worker email requests, with an assertion in setup request tests (FR-003/NFR-003). This avoids a potential HTTP 403 after connectivity is restored; it is not asserted to resolve the observed timeout. Reference: https://resend.com/docs/api-reference/introduction#user-agent.

### Local setup transport deadline correction

Owner continued receiving timeouts despite a successful browser check and one successful terminal GET. For FR-003/NFR-003, replace local setup's native fetch transport with Node HTTPS and a single 45-second overall deadline. This removes fetch's separate connection timeout from the setup path and accommodates the observed slow connection; it does not prove the underlying intermittent connectivity problem is resolved. No dependency, system DNS/proxy, public deployment or Worker payment behavior changes. Keep certificate verification enabled, restrict requests to the fixed Resend HTTPS endpoint, cap the response at 64 KiB, and neither follow redirects nor automatically resend. Setup displays its longer deadline before submitting.

Validation: the new credential-free transport returned the expected HTTP 401 from Resend in about 11 seconds. Lint, build and all 41 tests pass, including TLS/deadline propagation and rejecting insecure/unexpected destinations without transmitting. Successful keyed submission and inbox delivery remain unverified until the owner reruns the private prompt. Reference: Node HTTPS request documentation, https://nodejs.org/api/https.html.

### Resend setup accepted and app restarted

Owner completed the private setup successfully: Resend accepted the connection-test email and settings were saved in ignored .dev.vars. Presence checks confirmed test mode/key/recipient without printing their values. Restarted the confirmed local Vite process to load the settings. Browser now shows kitchen sign-in; owner must sign in again to inspect Customer emails and test saved status notifications. Inbox arrival and actual end-to-end order-status email submission/delivery remain unconfirmed. Test routing is still restricted to the configured Resend account recipient; no business-domain sending or public release was enabled.

Owner confirmed receipt of the Resend connection-test email after the local app restart. The provider setup and inbox check are now verified. This confirms delivery of the setup message only; accepted/preparing/ready order-notification delivery remains a separate end-to-end check. Sandbox recipient restriction and all production release gates remain in place.

Browser verification after owner sign-in: Customer emails shows “Test email sending configured”; an owner-triggered Ready notification is recorded as Submitted to provider. Its inbox delivery has not been separately confirmed. No order status was changed by the agent during this check.

## Step 12: dedicated tracking immediately after payment

Owner clarified that customers should land directly on tracking after payment, without using the reference/email lookup form. Existing Stripe success URLs already return to the checkout's private #payment/<token> page. Preserve that URL and its parameters, so pending Stripe sessions and idempotent checkout retries remain compatible. Requirements: FR-021/022/043/044, NFR-003/007 and AC-002/005/007, plus the owner's explicit post-payment tracking request.

Render the payment return as a dedicated TMC pickup-tracking page with help phone, progress, ETA and sandbox notice. Remove storefront menu-preview navigation/cart/banner from this page. Clarify the automatic return in checkout wording, replacing the stale statement that email is disconnected. No order-number/email re-entry is needed after payment; reference/email lookup remains a separate return-visit option. Server verification still controls acceptance; redirect alone never confirms an order. The existing five-second poll and stale-connection warning remain intact. Exact menu/prices and payment/storage behavior were not changed.

Add rendering checks for a dedicated tracker without lookup fields/menu-preview distractions, pending payment, Preparing/Ready/Picked-up and stale state. Assert that both legacy and Atlas checkout session success URLs point directly to the checkout token's tracker. Browser confirmed the dedicated layout on an existing paid synthetic order without altering any saved orders.

Validation for Step 12: lint, build, all 43 unit/behavior tests and the actual Atlas integration check passed. Browser full reload confirmed the title “TMC | Track Your Pickup” and the focused tracking layout; initial loading correctly waits for the server before displaying an accepted stage.

## Step 13: owner-controlled pickup time and kitchen offline mode

Owner requested manual pickup-time editing during busy periods and a single offline control; explicitly confirmed it should affect waiting/preparing customers and new orders. [Manual pickup controls](MANUAL_PICKUP_CONTROLS.md) records the requirement extension, exact timing semantics and validation. This is manual staff input, not automatic workload-based estimation. SRS baseline, menu, prices, paid-order verification and production release gates remain intact.

Add authenticated pickup-time setting and transactional updates of New/Preparing paid ASAP estimates, old/new audit history, safe request-receipt replay and serialization with payment confirmation. Trackers receive saved time and an update notice; checkout/storefront read server timing. Rename pause/resume controls to Go offline / Go online and show persisted pickup availability. Already-paid orders and in-flight verified payments remain safe while new checkout is blocked.

Validation: lint, build, all 45 tests and real Atlas integration pass. Browser confirmed new controls and offline/online behavior; public readiness showed orderingPaused true after Go offline. Restored the previous online state and retained the owner's 30-minute default. No owner order estimates/statuses were changed for UI testing. No additional dependencies, collections, migration or release actions.

## Step 14: individual order pickup estimates

Owner clarified that staff must edit time independently for each incoming order. Supports the owner-approved manual timing extension in [Manual pickup controls](MANUAL_PICKUP_CONTROLS.md), FR-031/043/044 and NFR-003/007; automatic dynamic estimates remain deferred. Add a dedicated control to each New/Preparing ticket and an authenticated, transactional API changing only that paid ASAP order's estimate and audit entry. Preserve all other orders, default time, statuses, payment verification and amounts. Customer tracking reads the updated time through the existing poll.

Reject stale expected-time edits, invalid minutes, Ready/Picked-up, unpaid/refunded, scheduled and non-test records. Deduplicate retries with the audit event identity; retain uncertain client request identities. Move the kitchen-wide control to Settings and label the bulk action explicitly to distinguish its effect. No owner order was edited for testing; actual Atlas validation uses isolated synthetic collections only.

Validation: lint, build and all 46 tests pass. Real Atlas integration passed with isolated synthetic data: only the selected order changes, new-order default/other customer stay unchanged, New and Preparing edits succeed, stale/invalid/unauthenticated/cross-origin and ineligible order edits fail, forced failure rolls back both ETA/audit, and concurrent retries produce one change. Browser confirmed the bulk control is now confined to Kitchen settings. The current owner kitchen has no active orders, so no synthetic paid ticket was manufactured there for UI testing. Existing offline state was preserved.

## Step 15: customer-facing kitchen closed state

Owner requested clear “Kitchen is closed” messaging and no website ordering when offline. Implements FR-014/NFR-006/007/AC-008 without changing paid-order handling. Lift validated readiness polling to the storefront and share its result with cart/checkout. Display a prominent closed notice on storefront views and closed status in the header/hero/cart/checkout; disable add/quick-add/menu/cart-increase/review/payment paths. Retain menu browsing, quantity decreases and paid tracking. Unknown/malformed readiness fails closed. The server returns customer-facing closed text and does not create an order or Stripe session for an offline checkout.

Validation: lint, build, all 49 tests and real Atlas integration passed. Tests cover offline/disconnected/hours states, malformed readiness, disabled homepage add controls, online re-enabling and server rejection without order/payment-session creation. No menu/prices, credentials, system configuration or release state changed. The existing kitchen offline setting was preserved.

Browser confirmation with the kitchen's existing offline setting: homepage shows “Kitchen is closed” in the main banner/header/hero, all five featured/quick-add buttons are disabled, and all 43 menu add buttons are disabled. Menu browsing remains available. No availability setting was changed during this check.

## Owner-supplied Hakka noodles and vada pav photos

Owner provided hakka_noodels.avif and butter_vadapav.avif and explicitly requested their use on the menu (FR-010/012 menu presentation). Copy the original AVIF assets into public/images and display them on the existing Veg Noodles and both Vada Pav portion entries. Keep the complete menu item/name/price block and historical database snapshot intact; these are presentation-only photo mappings. Add descriptive alternative text and lazy loading to menu images. No database, ordering/payment, review/testimonial or deployment changes are part of this photo update.

Validation: lint, build and all 49 existing tests pass. Confirmed byte-for-byte unchanged menu literals and unchanged copied image files. Browser decoded both AVIFs at 1000×600 and displayed the new photos on Veg Noodles and both Vada Pav entries; restored the complete 43-item menu after checking. No additional dependencies or database operations.

## Manual-only availability and connection-failure messaging

Owner approved manual Go offline as the only opening/closing control on October 24, 2026. Extends FR-033 as documented in MANUAL_PICKUP_CONTROLS.md. Remove hardcoded Toronto opening/cutoff enforcement from both MongoDB sandbox checkout/readiness and legacy D1 test routes; preserve manual pause, kitchen heartbeat, Stripe and storage guards. Update homepage and kitchen settings wording without changing published restaurant hours, menu or prices.

Fix NFR-006/007 messaging: an expired heartbeat or unavailable MongoDB pauses checkout as temporarily unavailable instead of incorrectly claiming deliberate closure. Shared storefront/cart/checkout availability remains fail closed and retries automatically. Confirmed manual pause still says Kitchen is closed. No stale availability cache, local fallback, insecure TLS, firewall change or public release.

Validation: lint, build and all 52 automated tests pass. Regression tests exercise actual checkout/readiness after 12:30 a.m., after 1 a.m., before opening, Sunday and both DST instants, plus manual-pause rejection and rendered connection-loss messaging. Added the manual-only readiness assertion to the isolated Atlas integration suite; real Atlas integration could not be rerun while address lookups time out. Initial running API reported MongoDB unverified; separate credential-free diagnostic output showed Atlas SRV/TXT DNS timeouts. A subsequent live readiness check recovered with kitchenConnected=true, orderingPaused=false, acceptingAsap=true and Stripe configured. Browser confirmed the customer connection notice during failure. The intermittent network/address-lookup cause remains unresolved; the wording fix does not claim to repair it. A direct MongoDB route unit test also checks historical-cutoff bypass, manual offline, disconnection and storage failure without requiring the external cluster.
