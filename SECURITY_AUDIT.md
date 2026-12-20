# Security audit

Audit: 2026-12-20. Repository-only evidence; live database/deployment/provider state not verified. Stage 1 only; all proposed changes await approval.


Source review only, not penetration testing or production certification. No cryptographic analysis performed.

| ID | Priority | Source evidence / impact | Proposed action |
|---|---|---|---|
| S1 | High | supabase-auth.js uses admin.createUser email_confirm:true | Add reviewed email verification/recovery flow |
| S2 | High | http.js buffers review JSON up to 17 MB before authorization; no rate limiter found | Auth-aware uploads, upstream size limits, shared rate limits; verify host limits |
| S3 | High | supabase-db.js service-role client is used for commerce | RLS does not constrain service role; audit every server path and add negative authorization tests |
| S4 | High | Most tests use SQLite/mocks; no live migration/role concurrency verification | Add real PostgreSQL transaction/RLS tests before migration |
| S5 | Medium | Public GET product reviews reads req.user without resolving currentUser | Eligible review orders unavailable to signed-in customers; add optional-auth resolution |
| S6 | Medium | Review delivery/ownership checks precede separate insert | Eligibility can race with refund; enforce invariant transactionally |
| S7 | Medium | Public review media, simple signatures, no moderation/removal workflow | Add media validation, deletion, moderation and privacy controls |
| S8 | Medium | Application edits/status/config lack full revision and submitted-question snapshot | Review concurrent writes, immutable submission schema/terms and decision audit |
| S9 | Medium | Approved distributor profile has no operational permission system | Do not treat profile as inventory/merchant authorization |
| S10 | Medium | Newer admin mutations lack consistent audit history; English text/JSON config editor | Complete audit/localization/admin UX before launch |
| S11 | Medium | Public catalog depends on popularity view but readiness only probes older schema | Validate migration readiness and compatibility |
| S12 | Medium | Background catalog refresh does not refresh rendered DOM; wallet cache can remain stale | Test stale price/voucher recovery; backend must remain authoritative |

Existing controls: server role middleware, HTML escaping, parameterized SDK/RPC calls, origin/sec-fetch-site mutation checks, HttpOnly/Lax cookies with production Secure flag, CSP/nosniff, bounded request bodies, receipt uniqueness/exact-amount checks and transactional stock/reward functions. Production demo guard exists. Deployment effectiveness is unverified; Vercel static responses may not inherit Node headers.

Unverified: live RLS, function grants/search_path, Storage policies, backup restore, TLS/proxy settings, Auth settings, monitoring, dependency advisories and provider controls. No merchant isolation can be claimed. No fixes applied in Stage 1.
