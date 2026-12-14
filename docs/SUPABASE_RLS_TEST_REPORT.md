# Phase 2 — Supabase PostgreSQL & RLS Isolation Test Report

**Test Date:** 2026-12-13  
**Database Engine:** PostgreSQL 18.x (Ephemeral isolated local cluster seeded cleanly with `00_supabase_auth_shim.sql` + migrations `202612120001` through `202612130012` + `dev_seed.sql`)  
**Suites Executed:**
1. `admin-dashboard/supabase/tests/01_isolation_and_rbac_tests.sql` (**9/9 PASS**)
2. `admin-dashboard/supabase/tests/02_phase2_rls_comprehensive_tests.sql` (**7/7 PASS**)

---

## 1. Phase 2 Comprehensive Test Matrix (`02_phase2_rls_comprehensive_tests.sql`)

| ID | Test Scenario | Persona / JWT Simulated | Observed Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| **`R1`** | TBH cannot read Bawaal or Crave It private records | TBH Brand Admin (`...0002`) | Saw own TBH orders, `0` Bawaal orders, `0` Bawaal printer jobs, `0` Crave It payment configs | **PASS** |
| **`R2`** | Bawaal cannot read Crave It or TBH private records | Bawaal Brand Admin (`...0007`) | Saw own Bawaal orders, `0` Crave It orders, `0` TBH orders, `0` Crave It configs, `0` TBH-only customer profiles | **PASS** |
| **`R3`** | Brand Admin blocked from mutating other brands | Crave It Brand Admin (`...0003`) | `INSERT` into TBH `categories` and `set_outlet_product_availability` for TBH Outlet A both raised exceptions | **PASS** |
| **`R4`** | Kitchen Staff / Outlet isolation (`Outlet A` vs `Outlet B`) | TBH Outlet A Kitchen Staff (`...0008`) | Read `1` Outlet A printer job & `0` Outlet B jobs; toggled Outlet A Paneer Tikka availability (`sold_out_records` audit trigger logged transition); `UPDATE products` denied (0 rows modified) | **PASS** |
| **`R5`** | Customer isolation & anti-escalation | Customer One (`...0010`) vs Customer Two (`...0011`) | Read own orders/favorites, `0` Customer Two orders/addresses/favorites; `payment_webhook_events` SELECT denied; `user_assignments` self-promotion to `super_admin` denied; `UPDATE customers SET is_active = false` raised trigger exception | **PASS** |
| **`R6`** | Super Admin platform-wide authorized access | Super Admin (`...0001`) | Read all `6` orders across all `3` brands and both customer profiles | **PASS** |
| **`R7`** | Global Offers Manager independence & PII isolation | Offer Manager (`...0009`) | Created cross-brand `DEV_OFFER_MGR` offer independently; read `0` private customer `orders` and `0` `payment_transactions` | **PASS** |

---

## 2. Baseline Integration Suite (`01_isolation_and_rbac_tests.sql`) — Re-Verified 9/9 PASS

- **Test 1**: Crave It manager blocked from TBH orders.
- **Test 2**: TBH Outlet A manager blocked from Outlet B orders, inventory, and status transitions.
- **Test 3**: Super Admin reads across all brands & outlets.
- **Test 4**: Sold Out at TBH Outlet A leaves TBH Outlet B & Bawaal Food `Available`.
- **Test 5**: Global Offers supports brand targeting, outlet exclusions, and blocks expired offers.
- **Test 6**: Self-privilege escalation blocked; `payment_configuration_secrets` unreadable by `anon`/`authenticated`.
- **Test 7**: Order state machine, `order_status_history`, and immutable `audit_logs` trigger verified.
- **Test 8**: `create_verified_order` rejects sold-out items (`409`), ignores client price overrides, enforces idempotency.
- **Test 9**: `finalize_verified_payment` settles verified payment & enforces `global_offers` usage limits (`max_redemptions_total`).

---

## 3. Critical Vulnerabilities Discovered & Fixed During Live RLS Testing

Executing real PostgreSQL 18 tests caught **two subtle security flaws** that static SQL review alone would have missed:
1. **`SECURITY DEFINER` Trigger Masking Caller Identity**: `guard_customer_self_update()` originally used `SECURITY DEFINER`, causing `current_user` inside the trigger to evaluate as `'postgres'` (the function owner) instead of `'authenticated'`, allowing Customer One to update `is_active = false`. Fixed in migrations `0010` and `0011` by removing `SECURITY DEFINER` from the trigger functions (`guard_customer_self_update()` and `enforce_assignment_integrity()`) while keeping helper lookups (`is_super_admin()`) as `SECURITY DEFINER`.
2. **Global Offers Role Leaking Private Orders via `analytics:view`**: Because `offer_manager` and `marketing_manager` hold global scope (`brand_id IS NULL, outlet_id IS NULL`) + `analytics:view`, `orders_select_policy` from `0007` accidentally exposed all customer `orders` PII rows to Offer Manager (`6` orders visible). Fixed in `202612130011` by requiring `is_super_admin()`, `orders:manage`, or `payments:view` (plus `can_access_outlet(outlet_id)`) on `orders` and `order_items` `SELECT` policies — blocking `offer_manager` (`0` private orders visible) while preserving full Global Offers access (`offer_redemptions` metrics).

---

## 4. Known Test Environment Limitation

- Storage bucket & `storage.objects` creation statements in `202612130012_supabase_storage_setup.sql` are guarded by `IF EXISTS (... table_schema = 'storage')`, so they executed as verified no-ops on standalone local PostgreSQL 18 (where Supabase's `storage` schema extension is absent) and must be verified post-`supabase db push` on hosted Supabase project `fuoztaohourqtmpasida`.
