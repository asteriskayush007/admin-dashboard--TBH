# Database Schema Validation Report

**Report Date:** 2026-12-13  
**Scope:** Validation of the 42-table relational design, isolation helpers, storage definitions, and three-brand isolation across `tbh`, `bawaal`, and `crave-it`  
**Overall Verdict:** **PASS (Static SQL Definition Completeness) / BLOCKED (Live Local `pg_catalog` Runtime Verification)**

---

## 1. Schema Definition vs. Local Runtime Validation Matrix (Step 4)

| Schema Object Category | Static SQL Audit (`0001`–`0012`) | Live Local DB Catalog Verification (`pg_catalog`) | Details |
| :--- | :--- | :--- | :--- |
| **All 42 Expected `public` Tables** | **PASS** (`42` unique tables) | **BLOCKED** | Docker/Supabase CLI & PG18 `initdb` blocked in sandbox (`shmget` / `docker.sock`). Tables: `brands`, `outlets`, `user_profiles`, `roles`, `permissions`, `role_permissions`, `user_assignments`, `categories`, `products`, `product_variants`, `addon_groups`, `addons`, `product_addon_groups`, `outlet_inventory_items`, `reorder_requests`, `outlet_product_availability`, `customers`, `customer_addresses`, `orders`, `order_items`, `order_status_history`, `loyalty_ledger`, `payment_configurations`, `payment_configuration_secrets`, `payment_transactions`, `refunds`, `staff_members`, `notifications`, `audit_logs`, `global_offers`, `offer_brand_targets`, `offer_outlet_targets`, `offer_product_targets`, `offer_redemptions`, `outlet_operating_hours`, `outlet_service_areas`, `product_images`, `sold_out_records`, `customer_favorites`, `order_item_addons`, `payment_webhook_events`, `printer_jobs`. |
| **Foreign Keys** | **PASS** (`85` valid FK references) | **BLOCKED** | Composite keys `(id, brand_id)`, `(outlet_id, brand_id)` preserve strict brand-to-outlet ownership. Live `information_schema` inspection pending local runtime. |
| **Indexes** | **PASS** (`33` unique indexes) | **BLOCKED** | Includes `uq_brands_order_prefix`, `uq_orders_order_token`, `uq_user_assignment_scope`, `idx_orders_brand_outlet_status`, `idx_printer_jobs_pending`, `idx_sold_out_records_outlet_time`. |
| **Triggers** | **PASS** (`28` triggers) | **BLOCKED** | Includes `trg_enforce_assignment_integrity`, `trg_audit_logs_immutable`, `trg_record_sold_out_history`, `trg_guard_customer_self_update`, and `updated_at` triggers. |
| **Functions / RPCs** | **PASS** (`19` unique functions) | **BLOCKED** | Includes `is_super_admin`, `has_permission`, `can_access_brand`, `can_access_outlet`, `transition_order_status`, `set_outlet_product_availability`, `create_verified_order`, `finalize_verified_payment`. |
| **RLS Enabled & Policies** | **PASS** (`42/42` RLS enabled; `74` `CREATE POLICY` statements) | **BLOCKED** | Two sensitive server-only tables (`public.payment_configuration_secrets` and `public.payment_webhook_events`) intentionally enable RLS with **0** `anon`/`authenticated` policies (default-deny for all client tokens; `service_role` only). |
| **4 Storage Buckets & Policies** | **PASS** (`brand-logos`, `product-images`, `offer-banners`, `receipt-archives` + `4` `storage.objects` policies) | **BLOCKED** | Verified in `202612130012_supabase_storage_setup.sql`; requires local Supabase Docker (`supabase start`) to verify `storage.buckets` + RLS live. |

---

## 2. Three-Brand & Outlet Isolation Architecture Check

Verified in SQL definitions ([0007](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/supabase/migrations/202612120007_rls_security_policies.sql), [0011](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/supabase/migrations/202612130011_phase2_rbac_and_rls_hardening.sql)) and development seed [dev_seed.sql](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/supabase/seed/dev_seed.sql):

- **Three Brands Covered (`tbh`, `bawaal`, `crave-it`):** All three canonical slugs exist cleanly in migrations (`202612130010`) and seed fixtures (**PASS** static check; live row verification **BLOCKED**).
- **Brand Isolation:** `can_access_brand(brand_id)` restricts Brand Admins (`brand_manager`/`brand_admin`) strictly to rows matching their assigned `brand_id` across catalog, orders, payments, staff, and storage folder prefixes (`split_part(name, '/', 1)`).
- **Outlet Isolation:** `can_access_outlet(outlet_id)` restricts Outlet Managers and Kitchen Staff (`outlet_inventory_items`, `outlet_product_availability`, `sold_out_records`, `orders`, `printer_jobs`) to their assigned `outlet_id` (**PASS** static policy inspection; live local RLS execution **BLOCKED** in sandbox, host execution required).
