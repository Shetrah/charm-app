# Current architecture and implementation inventory

Audit: 2026-12-20. Repository-only evidence; live database/deployment/provider state not verified. Stage 1 only; all proposed changes await approval.


## Runtime
Plain JavaScript browser IIFE in public/app.js, HTML/CSS, hash routing, localStorage cart/language, multilingual JSON dictionaries and service-worker PWA. No React, TypeScript, SSR or native app. Charm purple/teal styling includes product cards, responsive grids, admin sidebar drawer, dialogs and reduced-motion support. New distributor/review text is partly hardcoded English.

src/server.js uses the custom src/http.js router (named express locally; Express is not a dependency). api/index.js adapts Vercel rewrites. Production services: supabase-db.js, supabase-auth.js, supabase-shop.js and supabase-storage.js. Legacy db.js/shop.js/sqlite.js/sqlite-test-server.js/referral.js/loyalty-test.js preserve test implementations; SQLite tests are not production PostgreSQL verification.

## Dependencies, integrations and deployment
package.json declares @supabase/supabase-js ^2.120.1 and nodemailer ^10.6.7, locked by package-lock.json. Node 22.x, npm scripts start/check/test; no compilation build. Vercel serves public and runs checks/tests, rewriting API traffic to Node. Supabase supplies PostgreSQL, Auth and Storage. SMTP sends referral invitations when configured. No payment-provider adapter found.

Required variable names: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY. SITE_URL, NODE_ENV, CHARM_DEMO_PAYMENTS affect runtime. Mailer uses SMTP_HOST/PORT/SECURE/USER/PASS and MAIL_FROM, absent from .env.example. Secrets were not read. Startup probes auth_user_id and bootstrap_app rather than validating every migration. SQL is manually applied; file presence does not establish deployment.

## Authentication and data relationships
Auth UUID links to BIGINT users.id via auth_user_id. Roles are customer/admin from shop profiles. HTTP-only SameSite=Lax cookies carry access/refresh tokens, Secure in production. Legacy login can link old password-backed profiles. New registration auto-confirms email; recovery/MFA UI absent. Distributor approval creates a linked profile, not operational permissions.

users own orders, referral progress, reviews, wallet and distributor application records. products own variants/promotions; orders own items with localized variant snapshots. Reward audit and referral credits preserve qualification history. Loyalty ledger/rewards/vouchers/notifications form a separate wallet system. Location classifications use a many-to-many join. Distributor profiles link existing users and applications. No merchant tenancy model exists.

## Feature-to-target mapping
| Domain | Existing implementation | Missing / preserve |
|---|---|---|
| Customer | Auth/profile/order history/language | Recovery, verification, saved addresses, preferences |
| Products | Localized variants, gallery/images, promotions, stock, reviews/popularity | SKU, category model, moderation, pagination |
| Cart | Persistent local quantities/variant IDs; backend prices | Cross-device sync; preserve server authority |
| Orders | SQL atomic checkout, vouchers, manual payment, delivery states | Shipping zones, pickup allocation, full status timeline |
| Inventory | Variant stock reservation/restoration | Warehouses, transfers, movement ledger |
| Rewards | Product-specific referrals and independent points/vouchers | Preserve qualifications, idempotency, reversals |
| Distributors | Drafts, configurable text questions, review/profile | Documents, operating dashboard, scoped permissions |
| Locations | Multiple labels, admin management | Pickup authorization, commissions, stock ownership |
| Finance | Manual receipt confirmation; refund accounting | Provider payments/refunds, reconciliation, settlements |
| Admin | Catalog, customers, orders, rewards, audit, locations/applications | Granular finance/support/operations roles |

## Declared database tables

| Table | Migration |
|---|---|
| `schema_migrations` | 001_initial_schema.sql |
| `users` | 001_initial_schema.sql |
| `sessions` | 001_initial_schema.sql |
| `products` | 001_initial_schema.sql |
| `variants` | 001_initial_schema.sql |
| `promotions` | 001_initial_schema.sql |
| `settings` | 001_initial_schema.sql |
| `orders` | 001_initial_schema.sql |
| `order_items` | 001_initial_schema.sql |
| `progress` | 001_initial_schema.sql |
| `referral_credits` | 001_initial_schema.sql |
| `invites` | 001_initial_schema.sql |
| `product_rules` | 001_initial_schema.sql |
| `reward_audit` | 001_initial_schema.sql |
| `admin_audit` | 001_initial_schema.sql |
| `loyalty_configuration` | 007_loyalty_program.sql |
| `loyalty_rules` | 007_loyalty_program.sql |
| `loyalty_campaigns` | 007_loyalty_program.sql |
| `loyalty_ledger` | 007_loyalty_program.sql |
| `loyalty_referrals` | 007_loyalty_program.sql |
| `loyalty_rewards` | 007_loyalty_program.sql |
| `loyalty_vouchers` | 007_loyalty_program.sql |
| `loyalty_notifications` | 007_loyalty_program.sql |
| `product_reviews` | 008_product_reviews.sql |
| `location_classifications` | 009_business_locations.sql |
| `business_locations` | 009_business_locations.sql |
| `business_location_classifications` | 009_business_locations.sql |
| `distributor_recruitment` | 010_distributor_applications.sql |
| `distributor_applications` | 010_distributor_applications.sql |
| `distributor_profiles` | 010_distributor_applications.sql |

Migration 008 also defines product_purchase_popularity view/review-media bucket. Product-images bucket is prepared by the storage adapter. Inspect function overrides, grants, triggers and indexes in 001–010 against deployed schema before DDL.

## API inventory
Protection below is declared middleware, not a live security certification.

| Method | Route | Protection |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/logout` | Public |
| GET | `/api/me` | Public |
| PATCH | `/api/me` | Signed-in user |
| GET | `/api/products` | Public |
| GET | `/api/products/:id/reviews` | Public |
| POST | `/api/products/:id/reviews` | Signed-in user |
| POST | `/api/orders` | Signed-in user |
| GET | `/api/orders` | Signed-in user |
| GET | `/api/referrals` | Signed-in user |
| POST | `/api/referrals/invite` | Signed-in user |
| POST | `/api/rewards/claim` | Signed-in user |
| GET | `/api/loyalty` | Signed-in user |
| POST | `/api/loyalty/redeem` | Signed-in user |
| PATCH | `/api/loyalty/notifications/:id` | Signed-in user |
| GET | `/api/admin/summary` | Admin |
| GET | `/api/admin/settings` | Admin |
| PUT | `/api/admin/settings` | Admin |
| GET | `/api/admin/loyalty` | Admin |
| PUT | `/api/admin/loyalty/config` | Admin |
| GET | `/api/admin/loyalty/export` | Admin |
| POST | `/api/admin/loyalty/adjustments` | Admin |
| POST | `/api/admin/loyalty/rules` | Admin |
| PATCH | `/api/admin/loyalty/rules/:id` | Admin |
| DELETE | `/api/admin/loyalty/rules/:id` | Admin |
| POST | `/api/admin/loyalty/campaigns` | Admin |
| PATCH | `/api/admin/loyalty/campaigns/:id` | Admin |
| DELETE | `/api/admin/loyalty/campaigns/:id` | Admin |
| POST | `/api/admin/loyalty/rewards` | Admin |
| PATCH | `/api/admin/loyalty/rewards/:id` | Admin |
| PATCH | `/api/admin/customers/:id/loyalty` | Admin |
| GET | `/api/distributor-recruitment` | Public |
| GET | `/api/distributor-application` | Signed-in user |
| PUT | `/api/distributor-application` | Signed-in user |
| GET | `/api/admin/distributors` | Admin |
| PUT | `/api/admin/distributor-recruitment` | Admin |
| PATCH | `/api/admin/distributor-applications/:id` | Admin |
| GET | `/api/admin/locations` | Admin |
| POST | `/api/admin/location-classifications` | Admin |
| PUT | `/api/admin/locations/:id` | Admin |
| GET | `/api/admin/products` | Admin |
| PUT | `/api/admin/products/:id` | Admin |
| PUT | `/api/admin/products/:id/image` | Admin |
| GET | `/api/admin/promotions` | Admin |
| POST | `/api/admin/promotions` | Admin |
| PATCH | `/api/admin/promotions/:id` | Admin |
| DELETE | `/api/admin/promotions/:id` | Admin |
| GET | `/api/admin/orders` | Admin |
| GET | `/api/admin/customers` | Admin |
| POST | `/api/admin/orders/:id/confirm` | Admin |
| POST | `/api/admin/orders/:id/refund` | Admin |
| PATCH | `/api/admin/orders/:id` | Admin |
| PATCH | `/api/orders/:id` | Signed-in user |
| GET | `/api/admin/product-rules` | Admin |
| PUT | `/api/admin/product-rules/:id` | Admin |
| POST | `/api/admin/products` | Admin |
| POST | `/api/admin/products/:id/variants` | Admin |
| PUT | `/api/admin/products/:id/variants/:variantId/image` | Admin |
| DELETE | `/api/admin/products/:id/variants/:variantId` | Admin |
| GET | `/api/admin/audit` | Admin |