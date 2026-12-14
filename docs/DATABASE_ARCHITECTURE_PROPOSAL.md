# Common Database Architecture Proposal

**Prepared by:** Senior Software Architect, Backend Architect & Database Analyst  
**Date:** 2026-12-12  
**Status:** Design Proposal Only (No tables, migrations, or Supabase configuration created)

---

## 1. Existing Verified Functionality

Currently, **zero database tables or schemas exist** in the accessible workspace:
- Customer app (`src/`) uses static TypeScript data arrays + device-local `AsyncStorage` / `localStorage`.
- Admin dashboard (`admin-dashboard/`) uses static/in-memory mock Zustand stores aligned with clear TypeScript domain contracts (`BrandId`, `WorkspaceOutlet`, `MockOutletOrder`, `OutletItemAvailabilityState`, `GlobalOffer`, `AdminUser`).
- Website database schema: **Pending Website Source ZIP**.

---

## 2. Missing Functionality

1. Persistent relational storage for brands, outlets, menus, categories, variants, outlet-level availability, orders, order timelines, payments, customers, loyalty ledger, staff roles, and global offers.
2. Row-Level Security (RLS) / tenant isolation separating brand/outlet operator access while letting `super_admin` and cross-brand modules (`global_offers`) span all three brands.
3. Transactional audit trails for order status changes, payment webhooks, loyalty milestone accruals, and sold-out overrides.

---

## 3. Proposed Architecture (PostgreSQL / Supabase-Ready Multi-Brand Schema)

A single PostgreSQL database cleanly supports **TBH**, **The Bawaal Food**, and **Crave It** via explicit `brand_id` and `outlet_id` foreign keys, strict composite constraints, and outlet-isolated join tables.

### 3.1 Core Entity-Relationship Overview

```text
brands (1) ----< outlets (N)
   |                |
   |                +----< outlet_menu_availability (outlet_id, dish_id)  [ISOLATED SOLD-OUT]
   |                +----< outlet_inventory_items (outlet_id, ingredient_id)
   |                +----< orders (brand_id, outlet_id, customer_id)
   |
   +----< categories (brand_id)
   +----< dishes (brand_id, category_id) ----< dish_variants (half/full/single)
   +----< brand_payment_configs (brand_id, gateway_provider, merchant_id)

customers (global customer identity across app)
   +----< customer_addresses
   +----< customer_loyalty_ledger (tracks 8+1 cycle atomically, prevents race conditions)
   +----< orders ----< order_items + order_status_history + payment_transactions

admin_users ----< admin_role_assignments (role, brand_scope[], outlet_scope[])

offers (independent of outlet_context)
   +----< offer_brand_targets (offer_id, brand_id)
   +----< offer_outlet_targets (offer_id, outlet_id, is_excluded BOOLEAN)
   +----< offer_product_targets (offer_id, category_id / dish_id)
   +----< offer_redemptions (offer_id, order_id, customer_id, discount_amount)
```

### 3.2 Key Tables & Multi-Brand / Multi-Outlet Isolation Rules

1. **`brands`**:
   - `id` (UUID PK), `slug` (`'tbh' | 'bawaal' | 'crave-it'` unique), `name`, `theme_config` (JSONB), `is_active`.
2. **`outlets`**:
   - `id` (UUID PK), `brand_id` (FK → `brands.id`), `code` (unique), `name`, `address_line`, `zone`, `city`, `pincode`, `latitude`, `longitude`, `delivery_radius_km`, `operational_status` (`'open' | 'paused' | 'maintenance'`), `opening_hours` (JSONB).
   - **Rule:** Every outlet belongs to a single `brand_id` (if two brands share a physical cloud kitchen, model them as separate logical `outlets` rows under each `brand_id` with an optional shared `kitchen_facility_code` so menus, orders, and payments never mix).
3. **`categories`, `dishes`, `dish_variants`**:
   - `categories`: `id`, `brand_id` (FK), `slug`, `name`, `sort_order`, `is_active`.
   - `dishes`: `id`, `brand_id` (FK), `category_id` (FK), `sku`, `name`, `description`, `is_veg`, `image_url`, `prep_time_mins`, `tags` (`is_bestseller`, `is_chef_special`, `is_spicy`), `is_archived`.
   - `dish_variants`: `id`, `dish_id` (FK), `portion_key` (`'half' | 'full' | 'single'`), `label`, `price_paise` (INTEGER — avoids float rounding), `original_price_paise`.
   - **Integrity Constraint:** Composite FK or trigger ensures `dishes.brand_id = categories.brand_id`.
4. **`outlet_dish_availability` (Strictly Outlet-Isolated Sold Out)**:
   - Primary Key: `(outlet_id, dish_id)`.
   - Columns: `outlet_id` (FK), `dish_id` (FK), `is_available` (BOOLEAN, default `true`), `manual_status` (`'in_stock' | 'low_stock' | 'sold_out'`), `auto_stock_status`, `price_override_paise` (nullable), `reason`, `updated_by` (FK → `admin_users.id`), `updated_at`.
   - **Isolation Guarantee:** Toggling `Paneer Tikka` at TBH Outlet A updates ONLY row `(TBH_OUTLET_A, PANEER_TIKKA_DISH_ID)`. TBH Outlet B and all other brands read their own `(outlet_id, dish_id)` rows and remain completely unaffected.
5. **`inventory_items` & `reorder_requests`**:
   - Keyed by `(outlet_id, ingredient_sku)` for outlet-level stock counts, `min_threshold`, `current_qty`, and supplier reorder alerts.
6. **`customers` & `customer_addresses`**:
   - `customers`: `id` (UUID linked to auth user), `full_name`, `phone` (unique E.164), `email`, `created_at`. Shared identity lets one patron order seamlessly across TBH, Bawaal, and Crave It, while queries filter order history per `brand_id` when needed.
   - `customer_addresses`: `id`, `customer_id`, `label`, `address_line`, `area`, `city`, `landmark`, `pincode`, `lat`, `lng`, `is_default`.
7. **`orders`, `order_items`, `order_status_history`**:
   - `orders`: `id`, `order_number` (brand-prefixed sequence e.g. `TBH-10001`), `brand_id` (FK), `outlet_id` (FK), `customer_id` (FK), `address_snapshot` (JSONB — immutable even if user edits address later), `subtotal_paise`, `delivery_fee_paise`, `tax_paise`, `discount_paise`, `total_paise`, `applied_offer_id` (nullable FK), `is_loyalty_reward_order` (BOOLEAN), `payment_method`, `payment_status` (`'pending' | 'authorized' | 'paid' | 'failed' | 'refunded'`), `status` (`'pending' | 'confirmed' | 'preparing' | 'ready' | 'out_for_delivery' | 'delivered' | 'cancelled'`).
   - `order_items`: immutable snapshot of `dish_id`, `variant_id`, `dish_name_snapshot`, `portion_snapshot`, `unit_price_paise`, `quantity`, `line_total_paise` (ensures price changes never mutate past invoices, while reorder checks live `dishes` + `outlet_dish_availability`).
   - `order_status_history`: `id`, `order_id`, `from_status`, `to_status`, `changed_by_user_id`, `actor_type` (`'admin' | 'system' | 'customer'`), `note`, `created_at`.
8. **`brand_payment_configs` & `payment_transactions`**:
   - `brand_payment_configs`: `id`, `brand_id` (unique FK or per-outlet override), `provider` (`'razorpay' | 'cashfree' | 'stripe'`), `merchant_key_id` (public key ID only; secret stored in Vault/env), `webhook_secret_ref`, `cod_enabled`, `is_active`.
   - `payment_transactions`: `id`, `order_id`, `brand_id`, `provider`, `provider_order_id`, `provider_payment_id`, `signature_verified` (BOOLEAN), `amount_paise`, `status`, `raw_webhook_event_id` (idempotency unique key).
9. **`loyalty_ledger`**:
   - `id`, `customer_id`, `order_id` (unique FK for paid order credit or reward redemption), `entry_type` (`'earn_order' | 'redeem_ninth_free' | 'reversal_cancelled'`), `cycle_number`, `created_at`.
   - **Rule:** Loyalty progress is computed server-side inside the checkout DB transaction (`FOR UPDATE` row lock on customer loyalty summary) so duplicate taps cannot claim two free orders.
10. **`offers` (Independent Global Offers Architecture)**:
    - `offers`: `id`, `internal_code` (unique), `name`, `description`, `offer_type`, `status` (`'active' | 'scheduled' | 'paused' | 'expired' | 'draft' | 'archived'`), `brand_scope_mode` (`'all' | 'specific'`), `outlet_scope_mode` (`'all_of_selected_brands' | 'selected'`), `product_scope_mode` (`'all' | 'categories' | 'dishes'`), `discount_kind` (`'percentage' | 'flat' | 'bogo' | 'product_specific'`), `discount_value`, `min_order_paise`, `max_discount_cap_paise`, `allow_stacking` (BOOLEAN), `stacking_group`, `start_date`, `end_date`, `start_time`, `end_time`, `days_of_week` (TEXT[]), `created_by`, `updated_at`.
    - `offer_brand_targets (offer_id, brand_id)`
    - `offer_outlet_targets (offer_id, outlet_id, target_type: 'include' | 'exclude')` — supports both positive selection and **outlet-specific exclusions**.
    - `offer_product_targets (offer_id, category_id, dish_id)`
    - `offer_redemptions (id, offer_id, order_id, customer_id, brand_id, outlet_id, discount_paise, redeemed_at)`
11. **`admin_users`, `admin_roles`, `admin_assignments`**:
    - Maps authenticated operator (`auth.users.id`) to `role` (`super_admin`, `brand_manager`, `outlet_manager`, `finance_analyst`, `marketing_manager`) and arrays/join rows of permitted `brand_id`s and `outlet_id`s.
    - RLS enforces: `super_admin` sees all; `brand_manager` sees rows where `brand_id = ANY(assigned_brands)`; `outlet_manager` sees rows where `outlet_id = ANY(assigned_outlets)`; `offers` access is governed by `offers:manage` permission rather than `selectedOutletId`.

---

## 4. Risks and Dependencies

- **Concurrency & Overselling:** Marking an item sold out or redeeming the 9th free order during concurrent mobile checkouts requires atomic Postgres transactions + status checks inside the order creation RPC/endpoint.
- **Data Isolation via RLS + API Validation:** Frontend route guards (`PermissionRoute`) cannot enforce tenancy; every SQL query and Edge Function must verify JWT claims against `admin_assignments` and `brand_id`/`outlet_id`.
- **Order Number Collisions:** Use Postgres sequences (`CREATE SEQUENCE`) per brand rather than client `Math.random()` (`BH-${1000+random}`) used in `src/store/orderStore.ts`.

---

## 5. Questions Requiring Business Confirmation

1. Are customer accounts shared across all three brands (one phone number = one account, one 8+1 loyalty counter), or isolated per brand?
2. Can an offer be redeemed once per customer or multiple times per customer (`max_redemptions_per_user`, `total_budget_cap_paise`)?
3. Should menu prices be defined purely per `brand` with optional per-`outlet` price overrides, or completely distinct price books per city/zone?
4. Do all 3 brands share one legal GSTIN/merchant entity for invoicing/payments, or separate merchant accounts and separate tax configurations per brand?
