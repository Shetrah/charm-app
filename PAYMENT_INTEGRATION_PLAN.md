# Payment integration plan

Audit: 2026-12-20. Repository-only evidence; live database/deployment/provider state not verified. Stage 1 only; all proposed changes await approval.


Current: manual external payment references, admin exact-amount confirmation and duplicate receipt prevention in server.js and SQL RPCs. Refund recording reverses eligible loyalty accounting but sends no money. No Daraja/PayHero/Pesapal/Stripe adapter, provider callback or automatic reconciliation was found. Production demo guard exists.

Proposed: common initiate/status/verify/refund/event-normalization contract, with manual payment retained explicitly. Persist immutable amount/currency snapshots, attempts, events and state history. Verify callbacks using provider-supported authentication and server transaction lookup. Deduplicate callbacks and apply financial/order/reward effects transactionally once. Success redirects never confirm payment. Reconciliation and bounded retries handle missed/reordered events.

Before implementation: choose provider and review official current API/merchant-country eligibility; obtain sandbox/live accounts, callback configuration and credentials through secure settings. No provider API version or eligibility researched in Stage 1. Define partial payments, expiration, refund, chargeback and settlement policy.

Tests: success/failure/cancel; forged/wrong-amount callbacks; duplicate/reordered delivery; retries/timeouts; concurrent confirmation; full/partial refund reconciliation; stock/reward compatibility; production demo rejection. Actual sandbox results required before claiming integration; controlled live verification required before production acceptance.
