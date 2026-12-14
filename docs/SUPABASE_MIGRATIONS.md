# Phase 2 — Version-Controlled SQL Migrations Inventory

**Directory:** `admin-dashboard/supabase/migrations/`  
**Execution Policy:** Forward-only, additive migrations (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `ON CONFLICT DO NOTHING`). Zero destructive drops or data overwrites.

---

## 1. Existing & Phase 2 Migration Sequence

| Order | Migration File | Responsibility | Key Constraints, Indexes & Triggers |
| :--- | :--- | :--- | :--- |
| `0001`–`0006` | `202612120001`–`0006` | Core enums, `set_updated_at()`, `brands`, `outlets`, `user_profiles`, `roles`, `permissions`, `role_permissions`, `user_assignments`, catalog (`categories`, `products`, `product_variants`, `addons`, `addon_groups`), inventory, `outlet_product_availability`, `customers`, `customer_addresses`, `orders`, `order_items`, `order_status_history`, `loyalty_ledger`, payments, `staff_members`, `notifications`, `audit_logs`, `global_offers` & targets | Composite keys `(id, brand_id)`, `(outlet_id, brand_id)`, `(id, brand_id, outlet_id)`, integer paise amounts, append-only `audit_logs` trigger |
| `0007`–`0009` | `202612120007`–`0009` | Authorization helpers (`current_user_id`, `is_super_admin`, `has_permission`, `can_access_brand`, `can_access_outlet`), baseline RLS policies, `transition_order_status`, `set_outlet_product_availability`, `create_verified_order`, `finalize_verified_payment` | Strict `REVOKE ALL` on `payment_configuration_secrets` and `finalize_verified_payment` |
| **`0010`** | **`202612130010_phase2_ecosystem_extensions.sql`** | Adds missing Phase 1 tables & non-destructive columns across all 5 apps | `brands.order_prefix`/`order_seq`/`gst_rate_bps`/`deleted_at`; `outlets.timezone`/`supports_takeaway`/`supports_delivery`/`base_delivery_fee_paise`; `orders.order_token`/`fulfillment_type`/`takeaway_slot`; new tables: `outlet_operating_hours`, `outlet_service_areas`, `product_images`, `sold_out_records` (auto-trigger on `outlet_product_availability`), `customer_favorites`, `order_item_addons`, `payment_webhook_events`, `printer_jobs` (`printer_job_status`); customer self-update `is_active` guard trigger |
| **`0011`** | **`202612130011_phase2_rbac_and_rls_hardening.sql`** | Seeds canonical Phase 1 roles & fixes security bugs caught during RLS testing | Adds `availability:manage`, `printer:dispatch`, roles `brand_admin`, `kitchen_staff`, `offer_manager`; updates `enforce_assignment_integrity()` and `guard_customer_self_update()` to `SECURITY INVOKER` so `current_user` reflects actual caller; enables RLS on all 8 new tables; tightens `customers` SELECT isolation by ordered outlet; restricts raw `orders`/`order_items` PII away from global `offer_manager` (`analytics:view` cannot read raw orders without `orders:manage` / `payments:view`) |
| **`0012`** | **`202612130012_supabase_storage_setup.sql`** | Creates Storage buckets & Storage RLS policies | `brand-logos` (`2 MiB`, SVG/PNG/JPEG/WEBP), `product-images` (`5 MiB`), `offer-banners` (`5 MiB`), private `receipt-archives` (`2 MiB` PDF); enforces brand folder isolation via `split_part(name, '/', 1)` |

---

## 2. Applying Migrations to Hosted Supabase (`fuoztaohourqtmpasida`)

Migrations were validated locally against **PostgreSQL 18.x** and have **NOT** yet been pushed to the remote production database (`supabase db push`), adhering to Phase 2 non-destructive setup rules:

```bash
cd admin-dashboard
npx supabase link --project-ref fuoztaohourqtmpasida
npx supabase db push
```
