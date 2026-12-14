# Part 11 Integration & Verification Test Report

**Date:** 2026-12-12  
**Scope:** Common Backend (PostgreSQL 18.6 + Migrations 0001–0009), Admin Dashboard (`admin-dashboard/`), and Customer Application (`src/`)

---

## 1. Automated Verification Summary

| Check Suite | Command / Method | Result |
| :--- | :--- | :--- |
| **PostgreSQL Migrations (`0001`–`0009`) + Dev Seed** | Ephemeral PostgreSQL 18.6 cluster (`psql -v ON_ERROR_STOP=1`) | **PASS** (0 errors) |
| **SQL Isolation, RBAC, Sold-Out, Offers & Payments Suite (Tests 1–9)** | `admin-dashboard/supabase/tests/01_isolation_and_rbac_tests.sql` | **PASS** (`9 / 9` assertions passed) |
| **Admin Dashboard TypeScript (`tsc --noEmit`) & Build (`vite build`)** | `cd admin-dashboard && npm run typecheck && npm run build` | **PASS** (0 TS errors; 1,738 modules built, `dist/assets/index-CrWtiAWs.js` 562.45 kB) |
| **Customer App TypeScript (`src/**/*`)** | `./node_modules/.bin/tsc -p /tmp/customer-check.json --noEmit` | **PASS** (`CUSTOMER_TSC_PASSED`, 0 errors) |
| **Frontend Secret Scan** | `grep` for `SERVICE_ROLE_KEY`, `PAYMENT_WEBHOOK_SECRET`, live gateway keys across `src/` and `admin-dashboard/src/` | **PASS** (`NO_SECRETS_IN_FRONTENDS`) |

---

## 2. Database Integration Scenarios Verified on PostgreSQL 18.6

1. **Brand Isolation (Test 1):** `Crave It` brand manager reads Crave It orders (`1`) and gets `0` TBH orders.
2. **Outlet Isolation (Test 2):** `TBH Outlet A` manager reads Outlet A data only (`0` Outlet B orders/inventory); attempting `transition_order_status` on Outlet B fails with `Forbidden`.
3. **Super Admin Scope (Test 3):** Sees authorized orders across all brands/outlets.
4. **Sold Out Independence (Test 4):** Marking `Paneer Tikka` Sold Out at `DEV-TBH-A` leaves `DEV-TBH-B` and `DEV-BWL-A` `is_available = true`; cross-outlet toggle raises `Forbidden`.
5. **Global Offers Targeting & Exclusions (Test 5):** `marketing_manager` (no outlet scope) manages Global Offers independently; eligibility honors brand targets, excludes `DEV-TBH-B`, blocks untargeted `Crave It`, and blocks expired offers.
6. **Privilege Escalation & Payment Secrets (Test 6):** Non-super-admin cannot insert `super_admin` in `user_assignments`; `payment_configuration_secrets` rejects `authenticated` queries (`insufficient_privilege`); brand payment configs stay brand-isolated.
7. **Order Lifecycle & Immutable Audit Logs (Test 7):** Valid transition (`pending -> confirmed`) records `order_status_history` & `audit_logs`; invalid skip (`confirmed -> delivered`) fails; `DELETE FROM public.audit_logs` fails for both `authenticated` and table owner.
8. **Server Checkout, Sold-Out Rejection & Idempotency (Test 8):** `create_verified_order` rejects sold-out `Paneer Tikka` at Outlet A, succeeds at Outlet B with `payment_status = 'pending'`, and returns the exact same order ID on duplicate `idempotency_key`.
9. **Payment Webhook Security & Offer Usage Limits (Test 9):** Client role cannot invoke `finalize_verified_payment`; server role transitions `payment_status` to `'paid'`; Global Offer `max_redemptions_per_user = 1` enforces discount cap (`4600` paise) on first redemption and rejects second redemption.

---

## 3. Environment Limitations (Honest Disclosure)

- **No Live Cloud Supabase / Payment Gateway Credentials:** Because `VITE_SUPABASE_*`, `EXPO_PUBLIC_SUPABASE_*`, `supabase` CLI, `deno`, and sandbox gateway keys are not provisioned in this local environment, live network roundtrips against a hosted Supabase instance, Edge Function Deno runtime execution, and real payment gateway callbacks could **not** be executed end-to-end and remain pending environment provisioning.
- **Root ESLint Config:** `npx expo lint` prompted interactively to install ESLint config (`No ESLint config found`); cancelled without altering root configuration files.
- **Mock Preview Fallback:** Both frontends remain 100% functional using existing mock/local adapters when Supabase environment variables are not set.
