# Phase 8 Operations, Reliability & Scalability Runbook

---

## 1. Scalability & Reliability Architecture Review

1. **Database Query Bounds & Indexing:**
   - Core foreign keys, status filters, unique constraints, and RLS predicates are backed by explicit `CREATE INDEX` statements across migrations `202612120002`–`202612130012` (including composite brand/outlet/status indexes on `orders`, `outlet_product_availability`, and `audit_logs`).
   - Repository queries in `supabaseRepository.js` apply explicit result bounds (`.limit(limit)`, `.limit(100)` orders, `.limit(500)` analytics redemptions) to prevent full-table scans.
2. **Connection Management:**
   - Express uses `@supabase/supabase-js` HTTPS PostgREST (`REST` over TLS with keep-alive) rather than raw long-lived TCP Postgres connections per worker, avoiding Postgres connection exhaustion cleanly at moderate/high concurrency. If direct SQL drivers are added later, connect exclusively via Supabase Supavisor transaction pooling (`:6543`).
3. **Realtime Efficiency:**
   - React Native and Admin subscribe strictly to scoped filters (`orders:customer_id=eq...`, `outlet_product_availability:outlet_id=eq...`, `notifications:recipient_user_id=eq...`), paired with clean `unsubscribe` hooks on unmount and light fallback polling (`8s–10s`) on active tracking screens.
4. **Checkout Reliability & Retry Strategy:**
   - Client checkouts (`BawaalFood4`, `CraveIt`, `src/app/checkout.tsx`) persist an `idempotencyKey` across payment failures and modal cancellations (`POST /api/v1/orders` returns `200 duplicate: true` with existing Razorpay order instead of charging twice).
   - Razorpay webhooks (`POST /api/v1/payments/razorpay/webhook/:brandSlug`) persist event IDs in `payment_webhook_events` to guarantee idempotent retries when Razorpay re-delivers webhooks.
5. **Simplicity & Modularity:**
   - All domain logic lives in modular folders under one Express service (`modules/auth`, `brands`, `outlets`, `catalog`, `inventory`, `offers`, `customers`, `orders`, `payments`, `printer`, `notifications`, `admin`) — no microservices or distributed message brokers needed.

---

## 2. Monitoring, Alerting & Operational Checks

| Check | Endpoint / Location | Healthy Signal & Threshold |
| :--- | :--- | :--- |
| **API Health & Supabase Wiring** | `GET /api/v1/health` | HTTP `200`, `status: 'ok'`, `supabaseConfigured: true` |
| **Print Queue Health** | `GET /api/v1/printer/unprinted` + Kitchen Socket.IO | Print jobs clear `'queued' -> 'printed'` within `30s` of `payment_status = 'paid'` |
| **Payment Reconciliation** | `payment_transactions` vs `orders` + Razorpay Dashboard | Zero `pending` online orders after webhook settlement; `signature_verified = true` |
| **Rate Limit Monitoring** | Express HTTP `429 RATE_LIMITED` logs | Watch for sudden brute-force spikes on `/api/v1/auth` (`40/15min`) or `/api/v1/orders` (`60/5min`) |
| **Audit Trail Review** | `audit_logs` via Admin Dashboard | Track `TRANSITION_ORDER_STATUS`, Sold Out overrides, and Offer modifications |

---

## 3. Incident Playbooks

- **Printer Not Receiving Orders:** Verify Electron printer `PRINTER_API_KEY` header matches `env.PRINTER_API_KEY` and `x-printer-outlet-ids` contains the exact PostgreSQL `outlet_id` UUID; inspect `printer_jobs` status (`queued` vs `failed`).
- **Payment Verified in Razorpay UI but Order Still `pending`:** Check `/api/v1/payments/razorpay/webhook/:brandSlug` logs (`x-razorpay-signature` raw body verification) or have the client retry `/api/v1/payments/razorpay/verify`. Never manually mark `paid` without checking Razorpay Dashboard settlement status.
- **Emergency Rollback:** Execute [ROLLBACK_PLAN.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/ROLLBACK_PLAN.md).
