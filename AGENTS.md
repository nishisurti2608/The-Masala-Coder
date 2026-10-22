# Project instructions for Codex

- Treat `docs/SOFTWARE_REQUIREMENTS_SPECIFICATION.md` as the approved MVP requirements baseline.
- Treat solution analysis, architecture, and delivery plans as their documented versions/status. A draft is not approval.
- Keep payment and order states server-authoritative. Never create a kitchen-visible order based on client state or a Stripe redirect alone; require a verified payment event.
- Fail closed if the app cannot persist or verify the order safely. Do not automatically enable paid hosting or purchase a domain.
- Never store raw card information, expose secrets to the browser, or commit secrets and real customer information.
- Use the approved TMC palette: black, `#F5C033`, `#EE3239`, and `#AFC078`.
- Keep restaurant-managed delivery, third-party delivery aggregation, printer support, dynamic prep estimates, customer self-service removal/refunds, and revenue analytics out of MVP scope.
- Before changing behavior, link the change to an approved requirement and add/adjust meaningful tests for its risk. Run `npm run lint` and `npm run build` for code changes.
- Keep dependency changes minimal and verify Cloudflare platform behavior against current official documentation.
- Do not deploy, switch Stripe to live mode, alter owner accounts, or expose the site publicly without explicit release approval.
