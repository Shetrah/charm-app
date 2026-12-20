# Proposed target architecture

Audit: 2026-12-20. Repository-only evidence; live database/deployment/provider state not verified. Stage 1 only; all proposed changes await approval.


No architecture is approved or implemented in Stage 1.

Requested direction: pnpm/Turborepo monorepo; apps/mobile with Expo/Expo Router, apps/storefront with Next.js, optional separate apps/admin and retained specialized apps/api. Shared packages: types, validation, business-logic, api-client, configuration/utilities. Web/mobile UI remains platform-specific. Consider a single Next.js deployment with authorized admin routes initially; decide during review.

Preserve PostgreSQL transactional checkout, stock, payment, referral and loyalty truth behind typed services. Retain Node API during incremental cutover; choose Edge Functions only after runtime/ownership review. Never place service credentials in shared client bundles. Design web cookies and mobile secure token storage separately. Distributor classification does not grant tenant access.

Adopt strict TypeScript, Zod/React Hook Form, TanStack Query, Tailwind/NativeWind and Lucide only with purpose and compatibility checks. Stable versions must be researched from official sources at Stage 2; none selected here. Preserve brand and commerce IDs; do not blanket-convert existing keys to UUID.

Proposed sequence: lock behavior contracts/tests; shared services; read-only catalog; cart/account; transactional checkout; admin; mobile. Use staging, feature-gated routing and application rollback. Avoid finance dual writes.

Review decisions: separate admin deployment, Node/Edge boundaries, mobile/web session contracts, merchant/distributor/location ownership, staging backup access and initial payment provider. No scaffolding or dependency changes made.
