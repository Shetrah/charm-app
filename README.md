# Charm Online Shop 2.0

An updated version of the supplied Charm source project. Includes a responsive customer storefront, cart, account, referral dashboard, admin portal, SQLite storage, English/Kiswahili/Chinese UI and installable PWA shell. Core application uses Node.js 22.13+ built-in HTTP and SQLite; no npm dependencies are required. The original eight product groups, descriptions and sample variants are retained. The supplied ZIP contained source only, not a live database or product photographs.

## Run on Windows (PowerShell)

Extract the ZIP and open PowerShell in the `charm-system` folder. Use **Node.js 22.13 or newer** (prefer a supported LTS release).

```powershell
node -v
npm install
$env:ADMIN_EMAIL = "admin@charm.co.ke"
$env:ADMIN_PASSWORD = "REPLACE-with-your-own-strong-password"
$env:CHARM_DEMO_PAYMENTS = "1"
npm start
```

Open `http://localhost:3000/` for the customer home page. The storefront has separate Home, Shop, About and FAQs pages; the shop is also available at `http://localhost:3000/#/shop`. Admins can open `http://localhost:3000/#/admin` to sign in to the management portal. The credentials you set above are used on the first launch only. The demo database is `data/charm-demo.db`; payment simulation is deliberately enabled only when `CHARM_DEMO_PAYMENTS=1` and not in production. Use different emails for referral testing. In demo mode no money moves. Run `npm test` in a second terminal; tests use independent in-memory databases.

## Real payment workflow (manual verification)

Stop the demo server. In a new PowerShell terminal:

```powershell
$env:ADMIN_EMAIL = "admin@charm.co.ke"
$env:ADMIN_PASSWORD = "REPLACE-with-your-own-strong-password"
$env:CHARM_DEMO_PAYMENTS = "0"
npm start
```

The real-mode database defaults to `data/charm.db`. It will refuse to start if it contains demo-confirmed orders. Go to Admin > Reward rules and set actual business payment instructions (e.g. verified M-Pesa Paybill/Till and account details). A customer places an order, stock is reserved, and the order stays awaiting payment. They pay outside the app and submit their reference in My orders. An administrator checks the actual merchant payment statement, enters the real amount and receipt, then confirms the payment. The exact amount is required; a confirmed transaction reference cannot be reused. Only then does the reward engine run. Admin processes confirmed or free orders through Packed > Dispatched > Delivered. Cancelling an unpaid order returns reserved stock. If money was already received, reconcile it before cancelling; automatic refunds and paid/free-order cancellations are not implemented.

**There is no live M-Pesa STK Push, card checkout, provider webhook, or automatic bank reconciliation in this build.** A real provider account, API credentials, callback URLs, and sandbox/live reconciliation testing are necessary. No credentials were supplied. Demo mode is disabled in production. The code never requests a customer's M-Pesa PIN.

## Reward policy

- Every customer has a unique shareable referral code. The code is accepted at registration or first checkout; thereafter the referral association is locked. Direct referrer only, no downstream rewards. Different accounts owned by the same person are allowed; the same account and circular referrals are not.
- Three distinct referred accounts each buying the same product once earn one referral reward. Repeat orders from the same referred account do not count again for that product. The referrer must have a verified paid purchase of that product before claiming. Referrals before their own purchase can accumulate but cannot be claimed until eligibility is met.
- Three personal paid bottles of the same product, in one purchase or cumulatively, earn one reward. By default, personal and referral progress are separate; admin can enable combined progress. Each path consumes exactly the configured threshold on claim, with surplus carried forward. No free bottle earns progress.
- Claims are product-specific, and the customer selects any in-stock variant of the same product. Default reward is one bottle per claim, maximum three claims per account across all products; global cap is configurable (0 = unlimited). Per-product threshold, reward quantity and eligibility switches override/inherit global settings. The global enabled and own-purchases switches take precedence. Settings changes apply to existing unclaimed progress; paused programs do not accrue new progress. No rule is hard-coded into the UI.
- Successful payments, stock changes and reward claims are transactional. Checkout and claims accept idempotency keys; repeated matching requests return the existing order. The reward audit records credit/claim sources and order IDs.

## Admin features

Open `http://localhost:3000/#/admin` (or the matching deployed site URL) and sign in with the admin account created from `ADMIN_EMAIL` and `ADMIN_PASSWORD` on the first database startup. Admin access is not exposed as a customer navigation link; customers who open the admin route see only the sign-in form, while successful admin sign-in opens the management portal with separate overview, reward rules, products, promotions, orders, customers and audit pages. If the sign-in fails, confirm that the app is using the intended `DB_FILE` and that the entered credentials belong to a user with the admin role. Changing the environment variables does not overwrite an existing admin password. This app has no password-reset flow; back up the database and arrange a verified admin recovery before modifying live user records.

The storefront includes separate Home, Shop, About and FAQs pages, a responsive three-slide carousel with locally hosted artwork, featured products, category shortcuts, and an informational footer. The cart checkout highlights selected quantities, stock availability, product totals, delivery confirmation expectations, and the payment instructions relevant to the shop's manual workflow. The management portal uses a dedicated responsive sidebar. The dashboard includes orders, verified revenue, pending payments, free bottles, and customer count. Admins can search the product catalogue, add listings, edit variants, descriptions, prices, stock and visibility, and set product images using an HTTPS URL or upload a PNG, JPEG or WebP image up to 5 MB. Uploaded images are stored under `public/uploads`; include that directory in deployment persistence and backups. Schedule percentage discounts, pause or remove promotions, and manage global and product-level reward rules. The reward simulator compares repeat-purchase, referral-purchase and combined schemes using editable assumptions before the selected global method is activated. Results are illustrative, not margin or liability forecasts; product-specific rules remain active. Admins can also inspect referral activity, verify payments, process deliveries and review audit history. Replace sample product photos and review all prices and stock before launch.

The interface does not itself establish legally reviewed privacy, consumer, returns, delivery, tax or promotion terms, nor certify regulatory compliance. Configure and publish the shop's policies and have them reviewed for the operating jurisdiction before accepting real customers or payments.

## Deployment & data notes

- Keep the SQLite database on persistent local storage; use backups and HTTPS reverse proxy. Set `NODE_ENV=production`, `SITE_URL=https://your-shop.example`, and `DB_FILE` as needed. The production cookie requires HTTPS. Use a long unique admin password. Do not expose the database folder or secrets. Test backup/restore, rate limits, and operational capacity before launch. Multi-instance deployment, staff-specific admin accounts, password recovery, payment refunds, automated expiry of unpaid orders, structured shipping fees, and external security/load testing are outside this release.
- Core uses native Node HTTP and SQLite rather than the original Express/better-sqlite3 dependencies because the supplied dependency install failed in the build environment. Node 22's SQLite API may emit an experimental warning. Optional email invitations require `npm install --no-save nodemailer` and `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`; without SMTP the UI correctly reports that emails were not sent. Use the shareable referral link instead.
- If upgrading an existing database, make an offline backup first. Original orders did not record verified payment status, so existing orders are marked `legacy` (not included in verified revenue or eligibility). Old unverified progress and referral credits are archived in `legacy_progress` and `legacy_referral_credits`; live reward balances start from verified payments. Existing accounts, order history, product and stock rows, prior claim totals, and existing settings are retained. Review historical balances and cap settings with the client before migrating a real database. There is no automatic historical reconciliation.
- Review referral-program terms, product margin (especially free large variants), customer data and consumer protection obligations with a qualified local professional before commercial launch. Advertising is not implemented.

## Verification

`npm test`: 16 automated tests pass on Node.js 22.16.0, covering customer registration, admin authorization, same-product eligibility, separate/mixed progress, distinct account referrals, repeat purchases, personal bulk purchases, free claims and cap, stock, idempotency, manual payment verification, duplicate references, cancellation, fulfillment transitions, per-product settings, scheduled promotions, invitation validation and product-image uploads. `npm run check` validates JavaScript syntax. Browser smoke testing verified the carousel and featured products, variant selection in add-to-cart, admin sign-in, product creation/search, simulator layout and responsive widths from 375 to 1280 pixels without horizontal overflow. No real financial transactions or email deliveries were tested.
# charm-app
