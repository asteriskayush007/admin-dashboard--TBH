# Existing Supabase Project & Platform Configuration Audit

**Audit Date:** 2026-12-13  
**Project Name:** The Biriyani Heritage  
**Project Reference:** `fuoztaohourqtmpasida` (`https://fuoztaohourqtmpasida.supabase.co`)  
**Target Branch / Tier:** `main` · `PRODUCTION` · Compute: `Nano` · Region: `Northeast Asia (Tokyo)`  
**Overall Verdict:** **PASS (Project Reference Alignment) / FAIL (Backend & Multi-Client Env Gaps Found)**

---

## 1. Project Reference & Client Alignment Matrix (Step 1)

All secrets, tokens, passwords, and DB connection strings were excluded from output.

| Component | Env / Config Inspected | Supabase Target | Result | Configuration Findings |
| :--- | :--- | :--- | :--- | :--- |
| **Supabase Config** | [config.toml](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/supabase/config.toml) | `project_id = "fuoztaohourqtmpasida"` | **PASS** | Single project ref matches dashboard cleanly (`file_size_limit = "5MiB"`, `enable_anonymous_sign_ins = false`, `minimum_password_length = 8`). |
| **React Native App** | `.env`, [supabaseClient.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/lib/supabaseClient.ts) | `fuoztaohourqtmpasida.supabase.co` | **FAIL** (config gaps) | `EXPO_PUBLIC_SUPABASE_URL` & `EXPO_PUBLIC_SUPABASE_ANON_KEY` (`sb_publishable_...`, len `46`) match. **Issues:** `EXPO_PUBLIC_BACKEND_URL=http://localhost:5000` conflicts with `backend/.env` `PORT=5001` (and macOS `ControlCe` on `:5000`); `EXPO_PUBLIC_RAZORPAY_KEY_ID` (present in `.env.example`) is absent. |
| **Admin Dashboard PWA** | `admin-dashboard/.env`, [supabaseClient.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/src/lib/supabaseClient.ts) | `fuoztaohourqtmpasida.supabase.co` | **FAIL** (port mismatch) | `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` match. **Issue:** `VITE_CENTRAL_API_URL=http://localhost:5000` conflicts with `backend/.env` `PORT=5001` and macOS `:5000`. |
| **TBH Website** | `biryani-heritage-takeaway-website/.env`, `tbhApi.ts` | `fuoztaohourqtmpasida.supabase.co` | **PASS** (API match) / **WARN** (placeholders) | `VITE_BACKEND_URL=http://localhost:5001` matches `backend/.env` `PORT=5001`; `VITE_RAZORPAY_KEY_ID` uses `rzp_test_` test prefix; EmailJS keys (`VITE_EMAILJS_*`) still hold placeholder values. |
| **The Bawaal Food Website** | `BawaalFood4/.env`, `bawaalApi.ts` | `fuoztaohourqtmpasida.supabase.co` | **FAIL** (port/key gaps) | `VITE_SUPABASE_*` match. **Issues:** `VITE_BACKEND_URL=http://localhost:5000` mismatches `backend/.env` `5001`; `VITE_RAZORPAY_KEY_ID` & `VITE_BRAND_SLUG` omitted from `.env` (slug hardcoded as `'bawaal'` in `bawaalApi.ts`). |
| **Crave It Website** | `CraveIt/.env`, `CraveIt/src/lib/api.ts` | `fuoztaohourqtmpasida.supabase.co` | **FAIL** (port/key gaps) | `VITE_SUPABASE_*` match. **Issues:** `VITE_BACKEND_URL=http://localhost:5000` mismatches `backend/.env` `5001`; `VITE_RAZORPAY_KEY_ID` & `VITE_BRAND_SLUG` omitted from `.env` (`api.ts` defaults to `'crave-it'`). |
| **Central Express Backend** | `biryani-heritage-takeaway-website/backend/.env`, [env.js](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/backend/config/env.js) | `fuoztaohourqtmpasida.supabase.co` | **FAIL** | **`SUPABASE_SERVICE_ROLE_KEY` is EMPTY** (`supabaseConfigured: false`); `PORT=5001` mismatches 4 clients on `:5000`; missing `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `ADMIN_PWA_URL`, `RAZORPAY_WEBHOOK_SECRET*`, and per-brand Razorpay overrides for Bawaal & Crave It; `MONGODB_URI` & `RAZORPAY_KEY_ID` (`rzp_test_`) present. |
| **Electron Printer App** | `biryani-heritage-takeaway-website/printer-app/.env`, `main.js` | N/A (talks to backend) | **FAIL** | Contains only `BACKEND_URL=http://localhost:5000` (port mismatch vs `5001`) — missing `PRINTER_API_KEY` and `PRINTER_OUTLET_IDS`. |

---

## 2. Hosted Project Readiness Summary

- **Auth Endpoint (`GoTrue v2.199.0`):** HTTP `200 OK` (**PASS**).
- **Schema Cache Check (Read-Only):** All 25 tested ecosystem `public` tables returned `HTTP 404 PGRST205` (`Could not find the table ... in the schema cache`), confirming Dashboard state ("No migrations") and verifying **no** hosted schema initialization has occurred yet (**PASS** read-only check; **BLOCKED** for database usage until approved cutover/branching).
- **Legacy Order Data:** Active TBH legacy data remains in MongoDB (`MONGODB_URI` set in `backend/.env`), untouched.
