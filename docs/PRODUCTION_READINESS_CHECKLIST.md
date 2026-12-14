# Phase 7 Production Readiness Checklist

**Status:** **PENDING FINAL OPERATOR APPROVAL FOR CUTOVER**

---

## 1. Platform Verification Gates (Observed in Workspace)

- [x] **Supabase SQL Schema & RLS Policies (`admin-dashboard/supabase/migrations/`):** 12 versioned migrations (`0001`–`0012`) covering brands, outlets, RBAC, catalog, availability history, customers, orders, payment transactions, global offers, loyalty ledger, and storage.
- [x] **Central Backend Automated Suite (`biryani-heritage-takeaway-website/backend/`):** `21/21` integration tests passing across 5 suites (`backend.test.js`, `phase4_admin.test.js`, `phase5_websites.test.js`, `phase6_react_native.test.js`, `phase7_migration.test.js`).
- [x] **Admin Dashboard PWA (`admin-dashboard/`):** Isolated SPA/PWA build & TypeScript checks passing.
- [x] **Three Customer Websites Built & Verified:**
  - `biryani-heritage-takeaway-website/` (`tbh`, Pickup/Takeaway preserved): TypeScript & Vite build PASS.
  - `BawaalFood4/` (`bawaal`): `tsc -b && vite build` PASS.
  - `CraveIt/` (`crave-it`): `tsc --noEmit && vite build` PASS.
- [x] **React Native Customer App (`src/`):** `npx tsc --noEmit` PASS; Android (`1871` modules `.hbc`) and iOS (`1778` modules `.hbc`) Metro exports PASS.
- [x] **Secret Hygiene:** `.env` files gitignored; `migration-backups/` & `reconciliation-logs/` gitignored; zero service-role keys or Razorpay secrets in frontend code or documentation.
- [x] **Non-Destructive MongoDB Safeguard:** Zero destructive MongoDB commands exist; legacy models remain intact for retention & rollback.

---

## 2. Live Environment Pre-Cutover Tasks (Operator Action Required)

- [ ] **Hosted Supabase Env:** Verify production `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, and Phone OTP SMS provider configuration.
- [ ] **Razorpay Live/Sandbox Credentials:** Configure per-brand `RAZORPAY_KEY_ID_TBH`, `RAZORPAY_KEY_SECRET_TBH`, `RAZORPAY_KEY_ID_BAWAAL`, `RAZORPAY_KEY_SECRET_BAWAAL`, `RAZORPAY_KEY_ID_CRAVE_IT`, `RAZORPAY_KEY_SECRET_CRAVE_IT`, and `RAZORPAY_WEBHOOK_SECRET_*`.
- [ ] **Origin Lockdown Map:** Set `FRONTEND_URL`, `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL` to exact production HTTPS origins for server-side `FORBIDDEN_CROSS_BRAND_ORIGIN` enforcement.
- [ ] **Dry-Run & Export Against Production Cluster:** Execute `node scripts/migrateMongoToSupabase.js --export` and `npm run migrate:mongo` cleanly.
- [ ] **Maintenance Window Sign-Off:** Obtain explicit stakeholder sign-off before running `node scripts/migrateMongoToSupabase.js --apply`, `npm run verify:migration`, and switching DNS/traffic.
