# Incremental workspace
Legacy: npm start (port 3000), npm run check, npm test. Existing Vercel deployment unchanged.

Tooling is repository-local in .tools (ignored). Install with npm install --prefix .tools pnpm@10 typescript@5.9 turbo@2. Then PowerShell: .\.tools\node_modules\.bin\pnpm.cmd install.

Next catalog: set CHARM_LEGACY_ORIGIN to the legacy server origin in apps/storefront/.env.local; pnpm --filter @charm/storefront dev (port 3001). This origin is server-only; no Supabase key is exposed. Catalog uses live API data and error UI, no sample products. Purchases remain in the legacy shop.

Verify with pnpm -r typecheck and pnpm --filter @charm/storefront build. Root npm checks/tests remain required. Do not change Vercel root until parity/cutover review. Rollback: continue using existing public/Node deployment.

Versions: Next 16.5.3 from registry, TypeScript 5.9, React 19.2 compatible range. Official Next installation docs: https://nextjs.org/docs/app/getting-started/installation . Expo version not yet selected/installed; do not infer mobile readiness.

## Transactional storefront slice
Next now includes variant selection, cart, sign-in, order creation and manual payment-reference submission through a restricted same-origin API bridge. Keep CHARM_LEGACY_ORIGIN server-only. Configure the legacy service SITE_URL to its own origin; the bridge verifies browser Origin before forwarding to that trusted service. Next and legacy must share HTTPS production cookie semantics. Review deployment proxy/origin behavior in staging before release. Registration/rewards/admin remain in the legacy app; parity is incomplete.

The Next API bridge caps JSON at 100 KB and intentionally does not support media uploads. Browser end-to-end and live checkout verification are outstanding; a successful build alone does not establish payment/order correctness.
