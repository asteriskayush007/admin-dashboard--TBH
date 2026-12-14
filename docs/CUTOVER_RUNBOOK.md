# Phase 7 Controlled Production Cutover Runbook

> [!IMPORTANT]
> **DO NOT execute production cutover steps (`--apply` against production databases or DNS/traffic switching) without explicit operator approval and a scheduled maintenance window.**

---

## 1. Pre-Cutover Preparation (T - 24 Hours)

1. Confirm all Supabase SQL migrations (`202612120001` through `202612130012`) are applied cleanly in production Supabase.
2. Confirm seed rows exist in PostgreSQL for all three brands (`tbh`, `bawaal`, `crave-it`), active outlets, categories, products, variants, payment gateway public keys (`brand_payment_settings`), and Admin operator RBAC assignments.
3. Confirm all production `.env` secrets are provisioned securely in secret storage (never logged or committed):
   - Backend: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `RAZORPAY_KEY_ID_*`, `RAZORPAY_KEY_SECRET_*`, `RAZORPAY_WEBHOOK_SECRET_*`, `PRINTER_API_KEY`, `FRONTEND_URL`, `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `MONGODB_URI` (read-only export source).
   - Admin PWA & Websites & RN App: public keys ONLY (`VITE_*` / `EXPO_PUBLIC_*`).
4. Verify gitignore covers `migration-backups/` and `reconciliation-logs/`.

---

## 2. Step-by-Step Maintenance Window Procedure (Estimated 15–20 Min)

### Step A: Read-Only Backup & Pre-Flight Dry Run (T - 10 min)
```bash
cd biryani-heritage-takeaway-website/backend

# 1. Export full read-only JSON snapshot of MongoDB orders & counter sequence (gitignored directory)
node scripts/migrateMongoToSupabase.js --export --out=migration-backups/tbh_pre_cutover.json

# 2. Run read-only validation & dry-run transform check
npm run migrate:mongo
```
- Confirm `rejected=0` cleanly. If any rejected rows appear in `reconciliation-logs/rejected_records_*.json`, reconcile before proceeding.

### Step B: Brief Legacy Write Freeze / Read-Only Period (T = 0)
1. Announce short maintenance window (`5–10` minutes) during off-peak kitchen hours.
2. Pause legacy TBH Express write intake (or enable maintenance notice on legacy TBH web frontend) so zero in-flight MongoDB writes occur after snapshot export.
3. Verify zero pending unverified Razorpay webhooks from legacy cluster.

### Step C: Final Delta Export, Apply Backfill & Verify Parity
```bash
cd biryani-heritage-takeaway-website/backend

# 1. Final read-only MongoDB backup after write freeze
node scripts/migrateMongoToSupabase.js --export --out=migration-backups/tbh_final_freeze.json

# 2. Execute idempotent PostgreSQL backfill (requires explicit approval)
node scripts/migrateMongoToSupabase.js --apply

# 3. Verify 100% source-vs-target parity
npm run verify:migration
```
- Gate: Do NOT proceed unless `--verify` outputs `Reconciliation status: PASS`, `totalPaiseDelta: 0`, `missingOrderNumbers: []`, and `seqAligned: true`.

### Step D: Central API Switch & Webhook Activation
1. Route API traffic (`api.*`) to the new Supabase-backed Express service (`biryani-heritage-takeaway-website/backend/server.js`).
2. Update Razorpay Dashboard webhook endpoints to `/api/v1/payments/razorpay/webhook/:brandSlug` (`tbh`, `bawaal`, `crave-it`) using server `RAZORPAY_WEBHOOK_SECRET_*`.
3. Update Electron thermal printer client configuration with `PRINTER_API_KEY` + assigned outlet ID and verify authenticated Socket.IO join log (`🔌 Authenticated printer ... joined outlets`).

---

## 3. Post-Cutover Live Smoke Verification Checklist

1. **Legacy Lookup Compatibility:** Query `/api/orders/my-orders` using an existing historical `TBH-xxxx` + `orderToken` pair; verify receipt renders accurately.
2. **TBH Pickup Checkout & Print:** Place a ₹1 / test-mode pickup order on TBH web -> complete Razorpay -> verify `/api/orders/verify` succeeds -> confirm kitchen printer receives single job + order sequence increments cleanly (`TBH-<highestSeq + 1>`).
3. **Bawaal Food & Crave It Web:** Load `/api/v1/brands/bawaal/menu` & `/api/v1/brands/crave-it/menu`, test OTP login + `/cart/quote` + cross-origin protection (`403 FORBIDDEN_CROSS_BRAND_ORIGIN`).
4. **Admin Dashboard PWA:** Log in as Super Admin / Brand Admin / Outlet Manager -> toggle Sold Out at Outlet A -> verify Outlet B and websites reflect independent availability.
5. **React Native Mobile App:** Sign in with Phone OTP, load active brand catalog, verify quote, test checkout payment flow & live status refresh.

---

## 4. MongoDB Retention & Decommissioning Policy

- **Do NOT delete MongoDB database, Atlas cluster, or local Mongoose legacy models during cutover.**
- Place MongoDB credentials in **read-only role** after cutover (`30-day` retention window minimum alongside encrypted JSON backup `migration-backups/tbh_final_freeze.json`).
- Schedule `mongoose` dependency & `models/Order.js` removal ONLY after 30 days of verified production stability on Supabase PostgreSQL.
