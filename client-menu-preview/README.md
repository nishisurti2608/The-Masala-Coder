# TMC client menu preview

Static review of the owner-approved menu and food photos (FR-010/012). Includes no API, checkout, kitchen, database credentials or customer information. Publication authorized by the owner request for a live client review link.

The public preview includes Home, Menu, About Us, a Track Order preview notice, Visit Us, and direct restaurant delivery links supplied by the owner. It uses the shared storefront header. From the parent app checkout, regenerate HTML/CSS and copy current menu photos with `node scripts/build-client-preview.mjs`; browser routing, filtering and choices use `src/PublicPreview.tsx` and the shared storefront components, bundled to `dist/menu.js`. Keep this Site's identity and public audience for subsequent updates.

The mobile hamburger menu and food slider support browsing. Photo and menu buttons add selections to a browser-only review cart; cart quantities, choices, instructions, extras and upgrades use the shared menu/cart helpers bundled into dist/menu.js. No cart data is sent, and no checkout or kitchen order is created. Checkout availability is disclosed in the cart dialog rather than a homepage banner.

The October 30, 2026 owner request authorizes refreshing the existing public link with the latest 44-item snapshot. Run the generator and the parent project checks before publication. Runtime configuration, secrets and the main Worker build must never enter this static artifact.
