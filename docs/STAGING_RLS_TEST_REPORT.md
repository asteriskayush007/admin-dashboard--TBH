# Phase 9 — Hosted Staging RLS Verification Report

**Verification Date:** 2026-12-13  
**Target Supabase Reference:** `fuoztaohourqtmpasida`  
**Overall Verdict:** **BLOCKED — Hosted Auth JWT Execution Not Possible Yet**

---

## 1. Strict Phase 9 Verification Standard

Phase 9 requires real end-user **Supabase Auth JWTs** issued by the hosted staging project across all 8 RBAC roles (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) and explicitly prohibits using `service_role` bypasses or prior local-only shims as proof of hosted RLS compliance.

---

## 2. Role-by-Role Hosted RLS Matrix

| Role / Persona | Scope Required | Permitted Ops Tested | Forbidden Cross-Brand / Escalation Ops Tested | Hosted Staging Status | Limitation / Blocker |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | Platform-wide (`brand_id IS NULL`) | Cross-brand read/manage | N/A | **BLOCKED** | No hosted staging Auth users/JWTs; migrations not yet pushed/verified on hosted project |
| **TBH Brand Admin** | `tbh` only | TBH catalog, orders, configs | Bawaal & Crave It private `orders`, `payment_configurations`, mutations | **BLOCKED** | Same blocker |
| **Bawaal Brand Admin** | `bawaal` only | Bawaal catalog, orders, configs | TBH & Crave It private `orders`, `payment_configurations`, TBH-only customers | **BLOCKED** | Same blocker |
| **Crave It Brand Admin** | `crave-it` only | Crave It catalog, orders, configs | TBH `categories` insert, TBH `set_outlet_product_availability` | **BLOCKED** | Same blocker |
| **Outlet Manager** | Single assigned outlet | Assigned outlet inventory, orders, availability | Other outlets within same brand or other brands | **BLOCKED** | Same blocker |
| **Kitchen Staff** | Single assigned outlet (kitchen ops) | Outlet availability toggle, outlet `printer_jobs` | Product catalog price updates, other outlet `printer_jobs` | **BLOCKED** | Same blocker |
| **Offer Manager** | Global Offers (`global_offers` & targets) | Cross-brand offer CRUD & redemption stats | Customer PII in raw `orders`, `order_items`, `payment_transactions` | **BLOCKED** | Same blocker |
| **Customer** | Own `auth.uid()` profile & orders | Own `orders`, `customer_addresses`, `customer_favorites` | Other customers' orders, `payment_webhook_events`, `user_assignments` self-promotion, `customers.is_active` tamper | **BLOCKED** | Same blocker |

---

## 3. Code & Policy Baseline Observed in Repository

- Inspected migration inventory confirms RLS hardening policies reside in `admin-dashboard/supabase/migrations/202612120007_rls_security_policies.sql`, `202612130011_phase2_rbac_and_rls_hardening.sql`, and `202612130012_supabase_storage_setup.sql`.
- Historical local PostgreSQL 18 testing using `00_supabase_auth_shim.sql` (documented in [SUPABASE_RLS_TEST_REPORT.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/SUPABASE_RLS_TEST_REPORT.md)) was **not** a substitute for live hosted Supabase Auth (`GoTrue` JWT `sub` + `authenticated` role + PostgREST + Storage RLS) and was **not** counted as a Phase 9 `PASS`.

---

## 4. Required Unblock Steps

1. Confirm staging Supabase project and push `0001`–`0012`.
2. Provision 8 synthetic staging Auth users mapped in `user_assignments` (`dev-*-@example.invalid` or dedicated staging test emails).
3. Obtain real access tokens via `/auth/v1/token?grant_type=password` (with `VITE_SUPABASE_ANON_KEY`, never `service_role`) and execute permitted + forbidden `SELECT`/`INSERT`/`UPDATE`/`DELETE` checks against PostgREST + Storage.
