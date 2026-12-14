# FoodOps — Centralized Multi-Brand Integration & Management Demo Report

**Report Date:** 2026-12-13  
**Supabase Project Reference:** `fuoztaohourqtmpasida` (`main` branch · `ap-northeast-1` · `Nano`)  
**Workspace Root:** `/Users/anshyadav/Desktop/TheBriyaniHeritageApp`

> [!IMPORTANT]
> **Honest Verification Boundary:** No SQL migrations were pushed to `fuoztaohourqtmpasida`, Docker was not installed, and MongoDB was not modified. Automated cross-app tests (**26/26 PASS across 7 suites**) ran against `InMemoryPlatformRepository`, stubbed JWT verifiers, and mocked Razorpay API creation. Live hosted Supabase PostgreSQL integration remains **BLOCKED** until migrations `0001`–`0013` are approved/pushed, `prod_brands_seed.sql` is applied, and `SUPABASE_SERVICE_ROLE_KEY` is populated on the Express server.

---

## 1. Centralized Architecture

```mermaid
flowchart TB
  TBH["TBH Website (:5173)"] --> API
  BWL["The Bawaal Food Website (:5174)"] --> API
  CRV["Crave It Website (:5176)"] --> API
  ADM["Admin Dashboard PWA (:4173)"] --> API
  RN["React Native Customer App (:8081)"] --> API

  API["Central Express Backend (:5001)\nbiryani-heritage-takeaway-website/backend/"] --> PG["Hosted Supabase PostgreSQL (fuoztaohourqtmpasida)\nRLS + brand_id / outlet_id isolation"]
  API --> RZP["Per-Brand Razorpay Gateway"]
  API --> PRT["Outlet-Scoped Socket.IO Thermal Printers"]

  TBH -. "Public Auth (anon key)" .-> AUTH["Supabase Auth"]
  BWL -. "Public Auth" .-> AUTH
  CRV -. "Public Auth" .-> AUTH
  ADM -. "Public Operator Auth + Storage" .-> AUTH
  RN -. "Public OTP Auth + Realtime" .-> AUTH

  MONGO[("Existing MongoDB Cluster\n(Untouched Legacy Production Orders)")]
```

---

## 2. Application Connection & Configuration Matrix (Secrets Redacted)

All local client apps and defaults have now been aligned consistently to **`http://localhost:5001`** (avoiding macOS AirPlay `ControlCe` on `:5000`):

| Component | Config Files Updated / Verified | Supabase Target | Central Backend URL | Remaining Env Blocker |
| :--- | :--- | :--- | :--- | :--- |
| **Central Express Backend** | `biryani-heritage-takeaway-website/backend/.env`, `.env.example`, [env.js](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/backend/config/env.js) | `https://fuoztaohourqtmpasida.supabase.co` | `PORT=5001` -> `http://localhost:5001` | **BLOCKED:** `SUPABASE_SERVICE_ROLE_KEY` empty; missing `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `ADMIN_PWA_URL`, `RAZORPAY_WEBHOOK_SECRET*`, per-brand Bawaal/Crave It Razorpay keys. |
| **TBH Website** | `biryani-heritage-takeaway-website/.env`, `.env.example`, [tbhApi.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/src/lib/tbhApi.ts) | `https://fuoztaohourqtmpasida.supabase.co` | `http://localhost:5001` | None for local API URL (`PASS`); zero `service_role`. |
| **The Bawaal Food Website** | `BawaalFood4/.env`, `.env.example`, [bawaalApi.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/BawaalFood4/src/lib/bawaalApi.ts) | `https://fuoztaohourqtmpasida.supabase.co` | `http://localhost:5001` | Port aligned to `5001` (`PASS`); zero `service_role`. |
| **Crave It Website** | `CraveIt/.env`, `.env.example`, [api.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/CraveIt/src/lib/api.ts) | `https://fuoztaohourqtmpasida.supabase.co` | `http://localhost:5001` | Port aligned to `5001` (`PASS`); offline coupons fallback fixed; zero `service_role`. |
| **Admin Dashboard PWA** | `admin-dashboard/.env`, `.env.example` | `https://fuoztaohourqtmpasida.supabase.co` | `http://localhost:5001` | Port aligned to `5001` (`PASS`); direct frontend DB writes removed from `adminRepositories.ts`; zero `service_role`. |
| **React Native Customer App** | `.env`, `.env.example` | `https://fuoztaohourqtmpasida.supabase.co` | `http://localhost:5001` | Port aligned to `5001` (`PASS`); physical device runtime pending. |
| **Electron Printer App** | `biryani-heritage-takeaway-website/printer-app/.env`, `.env.example`, [main.js](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/printer-app/main.js) | N/A | `http://localhost:5001` | Port aligned to `5001`; `PRINTER_API_KEY` & `PRINTER_OUTLET_IDS` missing. |

---

## 3. Preflight Security, Backup & Seed Artifacts Prepared

- **Complete Migration & `SECURITY DEFINER` Audit (`0001`–`0013`):** [PRODUCTION_MIGRATION_PREFLIGHT_CHECKLIST.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/PRODUCTION_MIGRATION_PREFLIGHT_CHECKLIST.md) — documents exact dependency DAG, `REVOKE`/`GRANT` audit of all `14` active `SECURITY DEFINER` functions + `guard_customer_self_update`, native `pg_dump (18.6)` / `pg_restore (18.6)` backup & restore steps (no Docker), Supabase-managed exclusions (Auth settings, Storage binary files, Vault/Control-Plane secrets), and full backend env variable sourcing guide.
- **Canonical Production Brand Seed (Brands Only):** [prod_brands_seed.sql](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/supabase/seed/prod_brands_seed.sql) — idempotent `INSERT ... ON CONFLICT (slug) DO NOTHING` for `tbh`, `bawaal`, and `crave-it` only (zero invented outlets, staff, users, secrets, or test orders).
- **Management Demo Runbook & Safe Cleanup:** [MANAGEMENT_DEMO_SCRIPT.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/MANAGEMENT_DEMO_SCRIPT.md) — exact startup commands for all apps on `:5001`, walkthrough steps for `/integration-status`, and `TEST-DEMO-%` cleanup SQL.

---

## 4. Verification Results (`PASS` / `BLOCKED` / `NOT TESTED`)

| Check | Scope | Result | Evidence |
| :--- | :--- | :--- | :--- |
| **Express Routes & Cross-App Integration** | `GET /health`, `/api/health/database`, `/api/integration/status`, `/api/brands`, `/api/brands/:slug/outlets`, `/api/brands/:slug/menu`, `POST /api/orders`, `GET /api/orders`, Admin ops, RBAC & Global Offers | **PASS** (`InMemoryPlatformRepository`) / **BLOCKED** (live DB) | `cd biryani-heritage-takeaway-website/backend && npm test`: **26/26 passed across 7 suites**. Live `GET /api/health/database` fails closed (`503` unconfigured) with zero credential leaks. |
| **Security Migration `0013` & Privilege Tests** | `202612130013_security_rpc_lockdown.sql` + `03_rpc_privilege_remediation_tests.sql` | **PASS** (static review) / **NOT TESTED** (live Postgres) | Local PG `initdb` shared memory & Docker socket blocked in sandbox; awaiting approved remote push + execution. |
| **Admin Dashboard PWA & `/integration-status`** | [IntegrationStatusPage.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/src/features/integration/IntegrationStatusPage.tsx) (`npm run typecheck && npm run build`) | **PASS** | Dynamically reports live `/health`, `/api/health/database`, `/api/integration/status`, and endpoint probes (no hardcoded greens). |
| **Customer Websites (`TBH`, `Bawaal`, `CraveIt`)** | Port `5001` alignment + production builds | **PASS** | All three TypeScript/Vite builds verified. |
| **React Native App (`src/`)** | `npx tsc --noEmit` + `:5001` config | **PASS** (typecheck) / **NOT TESTED** (device) | Physical Android/iOS runtime unavailable in sandbox. |
| **Hosted Supabase DB Push & Live E2E** | `fuoztaohourqtmpasida` (`main` PRODUCTION) | **BLOCKED** | `0/13` remote migrations applied; `backups: []` (`pitr_enabled: false`); `SUPABASE_SERVICE_ROLE_KEY` unset; awaiting pre-push `pg_dump` + explicit approval. |
