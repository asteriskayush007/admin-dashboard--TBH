# Phase 7 Production Rollback Plan

**Trigger Criteria:** Roll back immediately if any of the following occur during cutover or within the initial monitoring window and cannot be resolved in `< 5` minutes:
- `verify:migration` reports `totalPaiseDelta !== 0`, missing paid orders, or mismatched `order_seq`.
- Live Razorpay payment verification (`/api/orders/verify` or `/api/v1/payments/razorpay/verify`) fails with valid signatures.
- Electron kitchen printer fails to receive confirmed TBH pickup orders (`printer_jobs` / Socket.IO).
- Cross-brand data leak or RLS authorization failure is detected.

---

## 1. Non-Destructive Preservation Guarantee

Because MongoDB records remain completely untouched (read-only) during Phase 7 migration and `migrateMongoToSupabase.js` performs zero deletes or updates on MongoDB, rolling back legacy TBH production traffic carries zero historical data loss for pre-cutover orders.

---

## 2. Step-by-Step Rollback Procedure (Target RTO < 10 Minutes)

1. **Freeze Intake Briefy:** Pause incoming checkout writes for 60 seconds while reverting routing.
2. **Revert API Routing / Process:**
   - Repoint production API load balancer / reverse proxy back to the previous legacy TBH backend deployment/branch (or disable v1 checkout traffic while diagnosing).
   - Restore legacy Razorpay webhook URL if updated during Step D of the Cutover Runbook.
3. **Export Any New Cutover-Window Supabase Orders:**
   - Run read-only query on Supabase PostgreSQL for any orders placed strictly after `cutover_start_timestamp` (`WHERE placed_at >= '<timestamp>'`) so manual reconciliation or replay into MongoDB can preserve any post-cutover paid transactions.
4. **Verify Legacy Operations:**
   - Confirm TBH home/menu loads and Razorpay legacy checkout + kitchen thermal printing pass smoke test.
   - Verify no duplicate Razorpay charges occurred (check Razorpay Dashboard Settlements vs `payment_transactions`).
5. **Preserve Evidence for Root-Cause Analysis:**
   - Retain `reconciliation-logs/*.json` and server logs without clearing Supabase staging/production tables until triage finishes.

---

## 3. Re-Cutover Gate

Before scheduling a second cutover attempt:
1. Root cause documented and covered by an automated regression test in `biryani-heritage-takeaway-website/backend/tests/`.
2. Fresh `--export`, `--apply`, and `--verify` pass cleanly on staging/production target.
