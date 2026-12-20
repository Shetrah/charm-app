# Charm Online Shop 2.0

An updated version of the supplied Charm source project. Includes a responsive customer storefront, cart, account, referral dashboard, admin portal, English/Kiswahili/Chinese UI and installable PWA shell. The application uses Supabase PostgreSQL for all runtime environments; isolated in-memory SQLite is retained only for automated tests. The original eight product groups, descriptions and sample variants are retained. No production database was available to migrate, so the Supabase database starts with the seeded catalogue.

## Run on Windows (PowerShell)

Extract the ZIP and open PowerShell in the `charm-system` folder. Use **Node.js 22.13 or newer** (prefer a supported LTS release).

```powershell
node -v
npm install
Copy-Item .env.example .env
# Edit .env with your local settings before starting.
npm start
```

For local development, fill in `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_ANON_KEY` in `.env` using the Supabase Dashboard values. The service-role key stays server-side; the anon/publishable key is used server-side for Supabase Auth sign-in. The app requires Supabase to start; there is no local database fallback. Never commit `.env`; only `.env.example` is tracked. To simulate payments while developing against Supabase, set `CHARM_DEMO_PAYMENTS=1` (this is ignored in production).

Open `http://localhost:3000/` for the customer home page. The storefront has separate Home, Shop, About and FAQs pages; the shop is also available at `http://localhost:3000/#/shop`. Admins can open `http://localhost:3000/#/admin` to sign in to the management portal. Register an account, then promote that account to admin in Supabase as described below. Payment simulation is deliberately enabled only when `CHARM_DEMO_PAYMENTS=1` and not in production. Use different emails for referral testing. In demo mode no money moves. Run `npm test` in a second terminal; tests use independent in-memory databases.

## Real payment workflow (manual verification)

Stop the demo server. In a new PowerShell terminal:

```powershell
$env:CHARM_DEMO_PAYMENTS = "0"
npm start
```

The app connects directly to Supabase using `SUPABASE_URL` and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Production refuses to start if it contains demo-confirmed orders. Go to Admin > Reward rules and set actual business payment instructions (e.g. verified M-Pesa Paybill/Till and account details). A customer places an order, stock is reserved, and the order stays awaiting payment. They pay outside the app and submit their reference in My orders. An administrator checks the actual merchant payment statement, enters the real amount and receipt, then confirms the payment. The exact amount is required; a confirmed transaction reference cannot be reused. Only then does the reward engine run. Admin processes confirmed or free orders through Packed > Dispatched > Delivered. Cancelling an unpaid order returns reserved stock. If money was already received, reconcile it before cancelling; automatic refunds and paid/free-order cancellations are not implemented.

**There is no live M-Pesa STK Push, card checkout, provider webhook, or automatic bank reconciliation in this build.** A real provider account, API credentials, callback URLs, and sandbox/live reconciliation testing are necessary. No credentials were supplied. Demo mode is disabled in production. The code never requests a customer's M-Pesa PIN.

## Reward policy

- Every customer has a unique shareable referral code. The code is accepted at registration or first checkout; thereafter the referral association is locked. Direct referrer only, no downstream rewards. Different accounts owned by the same person are allowed; the same account and circular referrals are not.
- Three distinct referred accounts each buying the same product once earn one referral reward. Repeat orders from the same referred account do not count again for that product. The referrer must have a verified paid purchase of that product before claiming. Referrals before their own purchase can accumulate but cannot be claimed until eligibility is met.
- Three personal paid bottles of the same product, in one purchase or cumulatively, earn one reward. By default, personal and referral progress are separate; admin can enable combined progress. Each path consumes exactly the configured threshold on claim, with surplus carried forward. No free bottle earns progress.
- Claims are product-specific, and the customer selects any in-stock variant of the same product. Default reward is one bottle per claim, maximum three claims per account across all products; global cap is configurable (0 = unlimited). Per-product threshold, reward quantity and eligibility switches override/inherit global settings. The global enabled and own-purchases switches take precedence. Settings changes apply to existing unclaimed progress; paused programs do not accrue new progress. No rule is hard-coded into the UI.
- Successful payments, stock changes and reward claims are transactional. Checkout and claims accept idempotency keys; repeated matching requests return the existing order. The reward audit records credit/claim sources and order IDs.

## Optional points and voucher program

The separate loyalty wallet is disabled by default and starts with no points or historical purchase awards. After applying migration 007, an administrator can enable it and configure purchase, registration and referral points, delivery qualification, expiry, referral limits, reward tiers, targeted rules, campaigns and a fixed KES delivery fee in the loyalty admin page. New paid orders earn points; delivery-qualified points remain pending until delivery. Customers can redeem points for discount, free-delivery or free-product vouchers, and checkout applies the configured delivery fee and an eligible voucher atomically with inventory and voucher updates. Existing referral/free-product rewards remain independent.

Refund recording reverses eligible loyalty points and marks the order refunded, but does not send money to the customer; the administrator must complete any payment-provider refund separately. The loyalty configuration does not award points retroactively when enabled, and the points rules do not replace reviewed promotion, consumer, privacy, tax or delivery terms.

## Admin features

Open `http://localhost:3000/#/admin` (or the matching deployed site URL) and sign in with an account whose `role` is `admin` in Supabase `public.users`. Signing in through the regular shop login also redirects admins to the portal. The shop profile role—not Supabase Auth user metadata—controls access; customer profiles remain in the customer area. Admin access is not exposed as a customer navigation link; customers who open the admin route see only the sign-in form, while successful admin sign-in opens the management portal with separate overview, reward rules, products, promotions, orders, customers and audit pages.

To grant the first admin, create an account through the storefront's registration page, then run this in Supabase SQL Editor after replacing the email:

```sql
UPDATE public.users
SET role = 'admin'
WHERE email = lower(trim('admin@example.com'))
  AND role = 'customer';
```

All new registrations and logins use Supabase Auth. The app links each Auth UUID to its shop profile in `public.users`; user roles and commerce data remain in Supabase Postgres, and passwords are never read from the database. Existing accounts created by the previous version are migrated to Supabase Auth on their first successful login using their existing password hash, which is then cleared. If a valid Supabase Auth login has no shop profile, the app provisions a customer profile; promote it to admin in Supabase only when appropriate. This app has no password-reset flow; configure Supabase Auth recovery before launch.

The storefront includes separate Home, Shop, About and FAQs pages, a responsive three-slide carousel with locally hosted artwork, featured products, category shortcuts, and an informational footer. The language selector applies English, Kiswahili or Chinese throughout the storefront and admin UI, remembers the selected preference, and displays product/order content in that language. In product management, the selected language is the primary edit view; other translations remain available in an expandable section. The cart checkout highlights selected quantities, stock availability, product totals, delivery confirmation expectations, and the payment instructions relevant to the shop's manual workflow. The management portal uses a dedicated responsive sidebar, branded header, and footer links to the storefront and FAQs. Its dashboard includes orders, verified revenue, pending payments, free bottles, customer count and the six most recent transactions; while the overview is open, it refreshes every 30 seconds when the browser tab is visible. Admins can search the product catalogue, add listings, edit variants, descriptions, prices, stock and visibility, and set product images using an HTTPS URL or upload a PNG, JPEG or WebP image up to 4 MB. Uploaded product images are stored in the public Supabase Storage bucket `product-images`; the server creates the bucket on first upload if it is missing. Existing buckets must be public, and the server-side service-role key must have Storage access. Schedule percentage discounts, pause or remove promotions, and manage global and product-level reward rules. The reward simulator compares repeat-purchase, referral-purchase and combined schemes using editable assumptions before the selected global method is activated. Results are illustrative, not margin or liability forecasts; product-specific rules remain active. Admins can also inspect referral activity, verify payments, process deliveries and review audit history. Replace sample product photos and review all prices and stock before launch.

The interface does not itself establish legally reviewed privacy, consumer, returns, delivery, tax or promotion terms, nor certify regulatory compliance. Configure and publish the shop's policies and have them reviewed for the operating jurisdiction before accepting real customers or payments.

## Vercel + Supabase deployment

- Vercel serves `public/` as static output and rewrites `/api/*` to the Node.js function at `api/index.js`. The function uses the official `@supabase/supabase-js` SDK and transactional PostgreSQL RPC functions; it does not use a direct PostgreSQL driver.
- Before deploying, open the Supabase Dashboard > SQL Editor and run `supabase/migrations/001_initial_schema.sql`, followed by `supabase/migrations/002_supabase_client_rpcs.sql`, `supabase/migrations/003_database_managed_admin.sql`, `supabase/migrations/004_admin_product_translations.sql`, `supabase/migrations/005_supabase_auth.sql`, `supabase/migrations/006_variant_images_and_order_snapshots.sql` and `supabase/migrations/007_loyalty_program.sql`. These are SQL files; do not paste JavaScript files into the SQL Editor. The app does not apply schema changes automatically. The RPC migrations include atomic checkout, reward claims, payment verification, administration operations and Supabase Auth profile linking. Migration 006 adds variant-specific images and preserves order-line labels when a variant is deleted; unpaid variants and the last variant on a product cannot be deleted. Migration 007 adds the disabled-by-default loyalty wallet, point ledger, vouchers, referral/campaign rules, delivery fees and refund reversals.
- In Vercel Project Settings, configure these variables for each environment you deploy:
  - `SUPABASE_URL`: the project URL from Supabase Dashboard > Project Settings > API.
  - `SUPABASE_SERVICE_ROLE_KEY`: the server-only key from the same page. Never expose it in browser code or a `NEXT_PUBLIC_*` variable.
  - `SUPABASE_ANON_KEY`: the project's anon/public or publishable key from the same page. It is used by the server to sign users in and refresh Auth sessions; do not put it in browser code for this app.
  - `SITE_URL`: the deployed HTTPS origin, for example `https://your-shop.example`.
- For local configuration, copy `.env.example` to `.env` and replace the example values with your Supabase project credentials. Node loads this file when you run `npm start`; Vercel reads its variables from Project Settings instead. Configure all three Supabase variables before starting or redeploying.
- Product image uploads automatically create the public Supabase Storage bucket `product-images` if it is missing. Keep the service-role key only in Vercel environment variables. Product uploads are stored in the bucket so they persist across serverless instances.
- Vercel sets `NODE_ENV=production`; demo payments remain disabled in production. After adding or changing environment variables, redeploy. The project root should be the repository root and the Framework Preset should be **Other**.
- The current source was confirmed unavailable for migration. The first successful app startup seeds the built-in eight-product catalogue. Register a user and promote that account to admin in Supabase; the local SQLite test database is not imported.
- Use the Supabase dashboard's backups/PITR appropriate to the plan and test restore before accepting real payments. The production cookie requires HTTPS. Do not expose connection strings, service keys, or the database folder. Multi-instance deployment, staff-specific admin accounts, password recovery, payment refunds, automated expiry of unpaid orders, structured shipping fees, and external security/load testing are outside this release.
- Email invitations use Nodemailer when `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` are configured; without SMTP the UI reports that emails were not sent. Use the shareable referral link instead.
- Review referral-program terms, product margin (especially free large variants), customer data and consumer protection obligations with a qualified local professional before commercial launch. Advertising is not implemented.

## Verification

`npm test`: 42 automated tests pass, covering the SQLite-only test harness, loyalty earning/redemption/refund flows, admin authorization and adjustments, checkout vouchers and delivery fees, customer registration, reward eligibility and caps, stock, idempotency, payment verification, cancellation, fulfillment, scheduled promotions, invitations, Supabase Auth registration, missing-profile provisioning, session refresh, legacy account migration/linking and stale-session handling, Supabase Storage SDK behavior and Vercel startup diagnostics. `npm run check` validates JavaScript syntax. Browser checks verified the storefront loading and service-error states, successful product loading and no horizontal overflow at a 760-pixel viewport. No live transaction, email delivery or Supabase migration execution was tested.
# charm-app

## Email verification setup
New signups must verify their address before signing in. In Supabase Authentication enable Confirm email, configure the project Site URL/allowed redirects to the deployed login page, and configure the Supabase Auth mail sender (production SMTP). This is separate from referral SMTP. Test signup, email receipt/link, sign-in and resend in staging. Existing confirmed/legacy accounts are not retrospectively unconfirmed. No session is returned at new registration. No database migration is needed.
