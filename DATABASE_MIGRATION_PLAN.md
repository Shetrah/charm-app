# Database migration plan

Audit: 2026-12-20. Repository-only evidence; live database/deployment/provider state not verified. Stage 1 only; all proposed changes await approval.


No SQL applied or migration created/edited in Stage 1.

Before DDL: obtain read-only deployed schema/migration inventory, function definitions/grants, indexes, constraints, triggers, RLS and Storage policy comparison to migrations 001–010. Preserve users/Auth linkage, BIGINT commerce IDs, referral associations, order snapshots, ledger and audit history. Reconcile counts, balances, stock and financial totals.

Proposed gates:
1. Backup and prove restore in isolated staging.
2. Establish PostgreSQL role and parallel transaction tests.
3. Resolve reviewed security/readiness findings additively.
4. Approve tenant/member/location ownership contracts before tenant tables.
5. Add payment attempts/events/refunds/history with unique idempotency constraints without rewriting existing receipts.
6. Add fulfillment/addresses/warehouse ledgers only after operational and fee contracts.
7. Backfill in bounded batches; validate constraints, counts and financial reconciliation before cutover.

Use expand/backfill/validate/cutover/contract. Keep old API compatible. No drop/recreate or blanket key conversion. Record lock/time budgets and rollback instructions. Roll back application first; restoring backups after new orders requires reconciliation, never blind overwrite. Destructive contraction requires separate approval and tested recovery.

Release criteria: staging migration, old/new interoperability, scoped-role isolation, no overselling/duplicate effects under concurrency, reconciled balances and explicit readiness checks. Live checks remain outstanding.
