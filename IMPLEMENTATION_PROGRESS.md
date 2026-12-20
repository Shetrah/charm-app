# Implementation progress

Audit: 2026-12-20. Repository-only evidence; live database/deployment/provider state not verified. Stage 1 complete; subsequent implementation authorized by user. Production cutover not performed.


Stage 1 repository audit completed with six requested reports. npm run check passed; npm test: 42 passed, 0 failed. Tests exercise legacy SQLite flows, mocked Supabase services and Vercel adaptation. No claim of live PostgreSQL/RLS or new distributor/location/review coverage.

Only audit documents were added during Stage 1. No source/configuration/package/database changes, framework installs or schema operations. Existing work preserved. No secrets read. No browser/mobile/native build, live provider, deployment latency or vulnerability-registry scan performed.

Audit review: preserve transaction/reward core. High-priority identity, request/rate-limit, service-role authorization and testing findings need review before modernization. Plans are proposals, not approved architecture.

Historical audit gate: superseded by subsequent user approval. Stage 2 and frontend/native slices are now in progress; Stages 3–8 are not complete. Existing migrations require deployment verification.

Outstanding evidence: deployed schema/role/storage comparison, restore drill, PostgreSQL concurrency and RLS tests, new feature regression tests, browser/device/accessibility checks and measured performance. Review deployment split, tenant ownership, session/service boundaries and first payment provider before dependent work.

## Approved continuation: email verification
User approved proceeding after Stage 1. New registrations now create unconfirmed Auth users, request a Supabase signup verification email, and receive no session. Login maps unconfirmed-email failures to a localized message. Resend endpoint/UI added. Existing already-confirmed accounts and legacy-account migration remain unchanged; retrospective verification enforcement is not implemented.

Validation: npm run check and 42 tests pass; registration mock now checks unconfirmed creation, resend and no session. Actual mail/link delivery remains untested. Supabase must enable email confirmations, configure Site URL/redirects to the login page and a working Auth mail sender. Custom SMTP in src/mailer.js is separate from Supabase Auth SMTP. Confirm templates and rate limits in staging before release.

The earlier Stage 2 approval hold is superseded by user approval. Stages 2–8 remain incomplete; no framework/native/payment build is claimed. No new SQL needed for this auth change.

## Stage 2 implementation in progress
Added pnpm workspace/Turborepo task configuration, strict TypeScript base, shared catalog/cart contracts and a separate Next.js App Router catalog at apps/storefront. It reads the real legacy API through server-only CHARM_LEGACY_ORIGIN and links purchasing to the current shop. This is a read-only migration slice, not replacement checkout. Existing deployment output and migrations are unchanged.

Local shared-contract typecheck passed. Full workspace dependency installation/build verification is still in progress. Expo, shared validation/query layers, admin migration and later stages remain incomplete. Do not deploy the new app as feature-complete.

Workspace validation update: pnpm installation completed and pnpm-lock.yaml generated. Both workspace typechecks and Next.js production build passed. Legacy npm tests rerun after dependency migration. Next catalog has not been connected to a live deployed API or browser-tested. Missing CHARM_LEGACY_ORIGIN displays configuration guidance; no production cutover performed.

## Next storefront transactional slice
Added Next client product/variant selection, persistent cart, quantity/remove controls, sign-in/out, account order display, server-priced order submission and manual payment-reference submission. A restricted same-origin Next API bridge forwards sessions to the existing backend; it rejects cross-origin mutations and unknown routes. Checkout request keys bind to cart/delivery signature for retry reuse. Existing shop remains production entry point. Fixed optional authentication resolution for review eligibility in the legacy server. Environment files under subprojects are now ignored.

Both workspace typechecks and Next production build passed before the final request-key adjustment; rerun checks recorded below. No browser end-to-end/live backend validation yet. This slice does not include registration/recovery UI, voucher/reward UI, migrated admin, Expo, warehouse/merchant finance or payment gateways. Do not cut over production.

## Next account/rewards continuation
Added new-account registration with email-verification guidance, resend form, wallet/voucher/reward display and points redemption with eligible free-product variant selection. Mutations call existing authorization and transactional SQL via the restricted bridge. Redemption keys survive uncertain failures and are removed after success/refreshed wallet. Reward voucher application at checkout, referral claims, profile/recovery and broader migration remain outstanding. Production Next build passed before redemption addition; subsequent typechecks recorded separately. No live email/reward/browser verification claimed.

## Expo migration started
Added Expo Router app, native catalog/variant selection, account sign-in and order list with Supabase public client and SecureStore session persistence. Backend token resolution now accepts Bearer Auth tokens alongside existing web cookies; authorization remains server-side. Added APK/AAB build profiles and mobile setup documentation. Dependency installation and native type/export validation are pending; no signed native build or device test claimed. Native cart/checkout and other feature parity remain incomplete.

## Current completion matrix
| Stage | Status | Evidence / remaining |
|---|---|---|
| 1 Audit | Repository audit complete | Live schema/environment review outstanding |
| 2 Architecture | Partial | Workspace/contracts/Next; Expo install and validation in progress; remaining shared layers not migrated |
| 3 Database | Not migrated | Production schema/backup/RLS verification not performed; no tenant or warehouse migration |
| 4 Backend | Partial | Existing transaction API retained; bearer-token support added; permissions/merchant/inventory services outstanding |
| 5 Frontend | Partial | Next catalog/cart/account/rewards slices; Expo catalog/account/cart source; admin/localization/full parity incomplete |
| 6 Payments | Not integrated | Manual confirmation only; provider selection/sandbox credentials still needed |
| 7 Testing | Partial | Existing 42 tests plus web type/build; live PostgreSQL, browser, native device/payment tests outstanding |
| 8 Deployment | Not cut over | Existing production entry unchanged; no APK/AAB/IPA or store submission |

Native cart/checkout source now uses existing transaction endpoints and persisted signature-bound retry keys. Native behavior remains unverified pending installed dependency/export checks. Build profiles are preparation, not a claim of signed binaries.

Native validation result: dependency install completed, native TypeScript passed, and Expo Android production JavaScript export succeeded (1108 modules). Output is an ignored JS/Hermes bundle, not an APK/AAB. Existing 42 tests and syntax checks passed after bearer-token support. Live Auth/checkout/device validation and remaining completion matrix gaps remain outstanding.

## Admin operations migration slice and build prerequisites
Added Next /admin overview, order list, status updates and exact-amount manual payment confirmation through explicitly allowlisted proxy paths. Every upstream admin request still requires server profile role authorization. This is not complete admin parity; products/settings/rewards/distributor/merchant/warehouse modules remain outstanding. No gateway confirmation is simulated.

Device inspection: adb is installed, but adb devices -l returned no attached devices. EAS CLI is not installed; signing/account access has not been established. Physical device and signed APK/AAB/iOS results cannot be claimed. Payment provider selection and secure sandbox configuration requested from user; implementation beyond manual payments remains outstanding.
