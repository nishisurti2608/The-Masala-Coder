# TMC client menu preview

Static review of the owner-approved menu and food photos (FR-010/012). Includes no API, checkout, kitchen, database credentials or customer information. Publication authorized by the owner request for a live client review link.

The public preview includes Home, Menu, About Us, a Track Order preview notice, Visit Us, and direct restaurant delivery links supplied by the owner. It uses the shared storefront header. From the parent app checkout, regenerate HTML/CSS and copy current menu photos with `node scripts/build-client-preview.mjs`; browser routing/filtering lives in `dist/menu.js`. Keep this Site's identity and public audience for subsequent updates.
