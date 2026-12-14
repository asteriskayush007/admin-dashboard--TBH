# Phase 9 — Staging Express Backend Verification Report

**Verification Date:** 2026-12-13  
**Backend Directory:** `biryani-heritage-takeaway-website/backend/`  
**Overall Verdict:** **FAIL / BLOCKED FOR HOSTED STAGING** (HTTP health/CORS/rate-limiter/error-redaction and 23/23 mocked tests pass locally, but `supabaseConfigured` is `false` and client-to-backend port configuration is mismatched)

---

## 1. Environment & Configuration Audit

Inspected key presence and non-secret values across `.env` files (no secret values exposed):

| Check | Observed Configuration | Expected for Staging | Status |
| :--- | :--- | :--- | :--- |
| `SUPABASE_URL` (`backend/.env`) | `fuoztaohourqtmpasida.supabase.co` | Confirmed staging Supabase project | **PASS** (host matches clients) / **BLOCKED** (staging identity unconfirmed) |
| `SUPABASE_SERVICE_ROLE_KEY` (`backend/.env`) | **EMPTY** (`len=0`) | Non-empty server-only key | **FAIL** |
| Backend port vs. client URL alignment | `backend/.env` has `PORT=5001` (`biryani-heritage-takeaway-website/.env` has `http://localhost:5001`), whereas `.env`, `admin-dashboard/.env`, `BawaalFood4/.env`, `CraveIt/.env`, and `printer-app/.env` all point to `http://localhost:5000` (port `:5000` is currently occupied by macOS `ControlCe` AirPlay Receiver) | Unified reachable staging backend URL across all 5 apps + printer app | **FAIL** |
| Per-brand Razorpay & Origin vars in `backend/.env` | Only `RAZORPAY_KEY_ID` (`rzp_test_` prefix), `RAZORPAY_KEY_SECRET`, and `FRONTEND_URL=http://localhost:5173` exist. Missing `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `ADMIN_PWA_URL`, `RAZORPAY_KEY_*_BAWAAL`, `RAZORPAY_KEY_*_CRAVE_IT`, `RAZORPAY_WEBHOOK_SECRET*` | Complete staging origin map & test-mode per-brand Razorpay keys | **FAIL** |
| Deployed remote staging URL | None present (`localhost` only across all 6 `.env` files; no staging URLs found in codebase) | Reachable HTTPS staging URLs | **BLOCKED** |

---

## 2. Live Runtime Checks Executed Against Actual Backend Config (`app.js` + `.env`)

Because sandbox blocks loopback TCP sockets (`connect EPERM 127.0.0.1`), `createApp()` was booted in-process loading actual `biryani-heritage-takeaway-website/backend/.env` with its real default `SupabaseRepository`:

| Endpoint / Check | Observed Output | Expected | Status |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/health` (status & redaction) | HTTP `200`, JSON `{"status":"ok","timestamp":"2026-12-13T14:27:18.915Z","service":"FoodOps Centralized Multi-Brand Express Backend","database":"supabase-postgresql","supabaseConfigured":false}`, zero secrets returned | HTTP `200`, `status: ok`, `supabaseConfigured: true`, no secrets | **FAIL** (`supabaseConfigured: false`; **PASS** on HTTP 200 & zero secrets) |
| Allowed CORS (`Origin: http://localhost:5173`) | `Access-Control-Allow-Origin: http://localhost:5173` | Matches configured origin | **PASS** |
| Unlisted CORS (`Origin: https://unlisted.example`) | HTTP `200`, `Access-Control-Allow-Origin` omitted (`NONE`) | No ACAO header returned | **PASS** |
| Rate limiter headers (`GET /api/v1/brands/tbh/menu`) | `ratelimit-limit: 180` emitted by `publicLimiter` (`authLimiter`: 40/15m, `checkoutLimiter`: 60/5m, `adminLimiter`: 240/1m) | Rate limiting active | **PASS** |
| Error handling when `SupabaseRepository` lacks key | Returns HTTP `500` `{"success":false,"error":{"code":"INTERNAL_ERROR","message":"Internal server error."}}` (stack logged server-side only, never leaked in response) | Safe JSON error without secrets | **PASS** (error safety) / **BLOCKED** (live DB query) |
| Live JWT verification via `supabase.auth.getUser()` | Requires live `SUPABASE_SERVICE_ROLE_KEY` + outbound HTTPS | Verified staging JWT check | **BLOCKED** |
| Brand origin mismatch in staging | Tested in automated mocked suite only; live cross-brand URL origins not deployed yet | Verified against staging domains | **BLOCKED** |

---

## 3. Re-Verified Automated Regression Baseline (Mocked Boundary)

Executed `cd biryani-heritage-takeaway-website/backend && npm test` (`node --test tests/*.test.js`):
- **Result:** **23 passed, 0 failed, 0 skipped across 6 suites** (`2098.17 ms`).
- **Explicit Boundary:** Uses `InMemoryPlatformRepository`, stubbed JWT verifiers, and mocked Razorpay order API creation (not hosted Supabase PostgreSQL).

---

## 4. Remediations Required Before Re-Test

1. Standardize local/staging backend URL (e.g., set `PORT=5001` or deployed staging HTTPS URL cleanly in `.env`, `admin-dashboard/.env`, `BawaalFood4/.env`, `CraveIt/.env`, and `printer-app/.env` so macOS port `5000` is avoided).
2. Populate staging `SUPABASE_SERVICE_ROLE_KEY`, `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `ADMIN_PWA_URL`, and per-brand Razorpay test/webhook secrets in `backend/.env` or staging host secret store.
3. Re-run `GET /api/v1/health` over HTTP/HTTPS and verify `"supabaseConfigured": true`.
