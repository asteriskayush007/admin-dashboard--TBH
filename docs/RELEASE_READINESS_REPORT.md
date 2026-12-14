# Phase 9 — Operational Verification & Release Readiness Report

**Report Date:** 2026-12-13  
**Ecosystem:** The Biryani Heritage (`tbh`), The Bawaal Food (`bawaal`), Crave It (`crave-it`), React Native App (`src/`), Admin Dashboard PWA (`admin-dashboard/`), Central Express Backend (`biryani-heritage-takeaway-website/backend/`), Electron Printer App (`biryani-heritage-takeaway-website/printer-app/`)  
**Release Verdict:** **NOT READY FOR PRODUCTION — HOSTED STAGING VERIFICATION BLOCKED**

---

## 1. Executive Gate Summary

Automated unit/integration suites (`23/23` passing using `InMemoryPlatformRepository`, stubbed JWT verifiers, and mocked Razorpay API creation) and client builds (`4` web builds + `tsc` + Expo bundle exports) confirm code integrity at the application layer. **However, Phase 9 live hosted staging verification cannot be signed off** because:
1. No confirmed staging-isolated Supabase project exists (`fuoztaohourqtmpasida` is referenced as the remote production target in [SUPABASE_MIGRATIONS.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/SUPABASE_MIGRATIONS.md) and has not had migrations `0001`–`0012` verified/applied remotely).
2. `biryani-heritage-takeaway-website/backend/.env` has `SUPABASE_SERVICE_ROLE_KEY=` (**EMPTY**), causing live `GET /api/v1/health` to report `"supabaseConfigured": false` (`FAIL`).
3. Client-to-backend port/URL mismatch: `backend/.env` uses `PORT=5001` (`biryani-heritage-takeaway-website/.env` uses `http://localhost:5001`), while `.env`, `admin-dashboard/.env`, `BawaalFood4/.env`, `CraveIt/.env`, and `printer-app/.env` target `http://localhost:5000` (port `:5000` is occupied on macOS by `ControlCe`).
4. Per-brand Razorpay keys/webhook secrets (`bawaal`, `crave-it`, `RAZORPAY_WEBHOOK_SECRET*`), non-TBH origin URLs (`BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `ADMIN_PWA_URL`), and `printer-app/.env` credentials (`PRINTER_API_KEY`, `PRINTER_OUTLET_IDS`) are missing.
5. No deployed staging URLs exist for the backend, Admin PWA, or three customer websites, and physical/simulator mobile devices (`adb`, `simctl`) are unavailable in this environment.

---

## 2. Phase 9 Step-by-Step Scorecard

| Phase 9 Step | Verification Scope | Outcome | Detailed Report |
| :--- | :--- | :--- | :--- |
| **Step 1** | Supabase project identity, connection, 12 migrations, FKs/triggers/policies | **BLOCKED** | [STAGING_DATABASE_VERIFICATION.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/STAGING_DATABASE_VERIFICATION.md) |
| **Step 2** | Real PostgreSQL staging tables & relationships | **BLOCKED** | [STAGING_DATABASE_VERIFICATION.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/STAGING_DATABASE_VERIFICATION.md) |
| **Step 3** | Real hosted Supabase Auth JWT RLS across 8 roles | **BLOCKED** | [STAGING_RLS_TEST_REPORT.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/STAGING_RLS_TEST_REPORT.md) |
| **Step 4** | Express Backend staging config, `/api/v1/health`, CORS, rate limit, errors | **FAIL / BLOCKED** | [STAGING_BACKEND_TEST_REPORT.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/STAGING_BACKEND_TEST_REPORT.md) |
| **Step 5** | Deployed staging URLs across TBH, Bawaal, Crave It, Admin PWA, RN App | **BLOCKED** | [LIVE_CHECKOUT_TEST_REPORT.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/LIVE_CHECKOUT_TEST_REPORT.md) |
| **Step 6** | 15-step live business workflow & Razorpay test-mode checkout | **BLOCKED** | [LIVE_CHECKOUT_TEST_REPORT.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/LIVE_CHECKOUT_TEST_REPORT.md) |
| **Step 7** | Android & iOS device/simulator verification | **NOT TESTED** | [DEVICE_TEST_REPORT.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/DEVICE_TEST_REPORT.md) |
| **Step 8** | Operational controls (Printer API key/outlet, Realtime, idempotency, logs, rollback) | **FAIL / BLOCKED** | Section 3 below |

---

## 3. Step 8 Operational Verification Details

| Operational Control | Observed Evidence | Status |
| :--- | :--- | :--- |
| **Printer API Key & Outlet Mapping** | `socketService.js` + `printer.routes.js` validate `x-printer-api-key` (timing-safe) and scope rooms by `outlet:${outletId}` (**PASS** in code & automated suite). However, `biryani-heritage-takeaway-website/printer-app/.env` contains **only** `BACKEND_URL=http://localhost:5000` — **`PRINTER_API_KEY` and `PRINTER_OUTLET_IDS` are missing** (`main.js` reads both) and target port conflicts with `backend/.env` `PORT=5001`. | **FAIL** |
| **Supabase Realtime Subscriptions** | `src/services/realtimeService.ts` opens Phoenix WebSocket to `/realtime/v1/websocket` with JWT token; hosted Realtime handshake blocked by unconfirmed/unpushed project and network isolation. | **BLOCKED** |
| **Duplicate Payment & Webhook Retry Idempotency** | Server HMAC verification (`timingSafeEqual`), idempotency key support, and `payment_webhook_events` dedupe verified in `npm test` (`23/23` mocked); live Razorpay test webhook delivery not yet executable without public HTTPS endpoint + `RAZORPAY_WEBHOOK_SECRET*`. | **BLOCKED** (live) / **PASS** (unit/mocked) |
| **Error Logs & Secret Redaction** | Verified in-process against real `.env`: missing service-role key logs error server-side only and returns `500 {"success":false,"error":{"code":"INTERNAL_ERROR","message":"Internal server error."}}`; `/api/v1/health` exposes zero secrets. External log aggregation/alerts not connected. | **PASS** (redaction) / **NOT TESTED** (staging APM) |
| **Backup & Rollback Procedures** | [ROLLBACK_PLAN.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/ROLLBACK_PLAN.md) & non-destructive MongoDB policy documented; live staging PITR/backup restore drill not executed. | **NOT TESTED** |

---

## 4. Blocking Checklist Before Re-Running Phase 9

- [ ] Confirm safe staging Supabase project identity (or provision separate staging Supabase project).
- [ ] Apply migrations `202612120001`–`202612130012` cleanly to the confirmed staging project and seed non-production test brands/outlets/users.
- [ ] Populate `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `ADMIN_PWA_URL`, `RAZORPAY_KEY_*` (test mode per brand), and `RAZORPAY_WEBHOOK_SECRET*` in staging backend env.
- [ ] Align `BACKEND_URL` / `VITE_BACKEND_URL` / `VITE_CENTRAL_API_URL` / `EXPO_PUBLIC_BACKEND_URL` / `printer-app/.env` to match the backend staging URL/port (not `:5000` on macOS).
- [ ] Add `PRINTER_API_KEY` and `PRINTER_OUTLET_IDS` to `printer-app/.env`.
- [ ] Deploy staging instances, execute live Steps 1–8 (real Auth JWT RLS, Razorpay test checkout/webhook, printer job delivery, Android/iOS device smoke test), and update these reports to `PASS` before requesting production cutover approval.
