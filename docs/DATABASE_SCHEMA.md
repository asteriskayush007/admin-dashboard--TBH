# Phase 1 — Centralized PostgreSQL Database Schema Design (Supabase)

**Database Engine:** PostgreSQL 15+ (Supabase)  
**Design Standard:** All monetary amounts stored as integer paise (`BIGINT` where `100 = ₹1.00`) to eliminate floating-point drift; tax percentages & stock quantities use `NUMERIC(10,3)` / `NUMERIC(5,2)`; all timestamps use `TIMESTAMPTZ` (stored UTC, converted at query/display time via `outlets.timezone`, default `'Asia/Kolkata'`).  
**Audit Alignment Note:** Merges & extends the foundation schema in `admin-dashboard/supabase/migrations/` with explicit operational tables required by the Phase 0 audit (`outlet_operating_hours`, `outlet_service_areas`, `product_images`, `sold_out_records`, `customer_favorites`, `order_item_addons`, `payment_webhook_events`, `printer_jobs`, and split `user_brand_access` / `user_outlet_access`).

---

## 1. Custom Domain Enums

- `brand_slug`: `'tbh' | 'bawaal' | 'crave-it'`
- `outlet_status`: `'open' | 'paused' | 'maintenance' | 'closed'`
- `fulfillment_type`: `'takeaway' | 'delivery'`
- `stock_status`: `'in_stock' | 'low_stock' | 'sold_out'`
- `order_status`: `'pending' | 'confirmed' | 'preparing' | 'ready' | 'out_for_delivery' | 'delivered' | 'cancelled'`
- `payment_status`: `'pending' | 'authorized' | 'paid' | 'failed' | 'refunded' | 'partially_refunded'`
- `payment_provider`: `'razorpay' | 'cod'`
- `refund_status`: `'requested' | 'processing' | 'succeeded' | 'failed'`
- `offer_type`: `'promo_code' | 'flash_deal' | 'combo_bogo' | 'loyalty_milestone' | 'brand_campaign'`
- `discount_kind`: `'percentage' | 'flat' | 'bogo' | 'product_specific'`
- `offer_status`: `'draft' | 'scheduled' | 'active' | 'paused' | 'expired' | 'archived'`
- `target_mode`: `'include' | 'exclude'`
- `printer_job_status`: `'queued' | 'dispatched' | 'printed' | 'failed'`

---

## 2. Module-by-Module Relational Schema

### Module A: Identity & Access Management

| Table | Columns & Types | Constraints, Indexes & Integrity Rules |
| :--- | :--- | :--- |
| **`profiles`** | `id UUID PK`, `auth_user_id UUID UNIQUE NOT NULL`, `full_name TEXT NOT NULL`, `email TEXT`, `phone TEXT`, `avatar_url TEXT`, `is_active BOOLEAN NOT NULL DEFAULT true`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | `FK auth_user_id -> auth.users(id) ON DELETE CASCADE`. Contains **zero inline admin role/privilege booleans** to prevent client escalation. |
| **`roles`** | `id UUID PK`, `code TEXT UNIQUE NOT NULL`, `name TEXT NOT NULL`, `description TEXT`, `is_system BOOLEAN DEFAULT true`, `created_at TIMESTAMPTZ` | Seeded codes: `'super_admin'`, `'brand_admin'`, `'outlet_manager'`, `'kitchen_staff'`, `'offer_manager'`, `'customer'`. |
| **`permissions`** | `code TEXT PK`, `module TEXT NOT NULL`, `description TEXT NOT NULL` | Atomic capabilities (`orders:view`, `orders:manage`, `menu:view`, `menu:manage`, `availability:manage`, `inventory:manage`, `payments:view`, `payments:refund`, `offers:manage`, `customers:view`, `analytics:view`, `staff:manage`, `settings:manage`, `audit:view`, `printer:dispatch`). |
| **`role_permissions`** | `role_id UUID NOT NULL`, `permission_code TEXT NOT NULL` | `PK(role_id, permission_code)`, FKs to `roles(id)` & `permissions(code)`. |
| **`user_brand_access`** | `id UUID PK`, `user_id UUID NOT NULL`, `role_id UUID NOT NULL`, `brand_id UUID NULL`, `is_all_brands BOOLEAN NOT NULL DEFAULT false`, `granted_by UUID NULL`, `is_active BOOLEAN NOT NULL DEFAULT true`, `created_at TIMESTAMPTZ` | `CHECK ((is_all_brands = true AND brand_id IS NULL) OR (is_all_brands = false AND brand_id IS NOT NULL))`. Unique partial index preventing duplicate active `(user_id, role_id, brand_id)`. Trigger blocks non-`super_admin` / non-`service_role` inserts. |
| **`user_outlet_access`** | `id UUID PK`, `user_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `role_id UUID NOT NULL`, `is_active BOOLEAN NOT NULL DEFAULT true`, `created_at TIMESTAMPTZ` | **Composite FK `(outlet_id, brand_id) -> outlets(id, brand_id)`**: mathematically prevents assigning a user to an outlet belonging to another brand. |

### Module B: Business Structure (Brands & Outlets)

| Table | Columns & Types | Constraints, Indexes & Integrity Rules |
| :--- | :--- | :--- |
| **`brands`** | `id UUID PK`, `slug brand_slug UNIQUE NOT NULL`, `name TEXT NOT NULL`, `short_name TEXT NOT NULL`, `tagline TEXT`, `primary_color TEXT NOT NULL`, `accent_color TEXT NOT NULL`, `support_email TEXT`, `support_phone TEXT`, `whatsapp_number TEXT`, `order_prefix TEXT UNIQUE NOT NULL`, `order_seq BIGINT NOT NULL DEFAULT 0`, `gst_rate_bps INT NOT NULL DEFAULT 500`, `is_active BOOLEAN DEFAULT true`, `deleted_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | `order_prefix` (`'TBH'`, `'BWL'`, `'CRV'`) + `order_seq` provides transactional PostgreSQL replacement for MongoDB `Counter`. Color hex check `^#[0-9A-Fa-f]{6}$`. `gst_rate_bps` (basis points: `500` = 5.00%, `0` = 0%). |
| **`outlets`** | `id UUID PK`, `brand_id UUID NOT NULL`, `code TEXT UNIQUE NOT NULL`, `name TEXT NOT NULL`, `address_line TEXT NOT NULL`, `area TEXT NOT NULL`, `city TEXT NOT NULL`, `state TEXT NOT NULL`, `pincode TEXT NOT NULL`, `latitude NUMERIC(9,6)`, `longitude NUMERIC(9,6)`, `phone TEXT NOT NULL`, `timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata'`, `supports_takeaway BOOLEAN NOT NULL DEFAULT true`, `supports_delivery BOOLEAN NOT NULL DEFAULT true`, `base_delivery_fee_paise BIGINT NOT NULL DEFAULT 3500`, `free_delivery_above_paise BIGINT DEFAULT 49900`, `status outlet_status NOT NULL DEFAULT 'open'`, `is_active BOOLEAN DEFAULT true`, `deleted_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | **`UNIQUE(id, brand_id)`** enables composite foreign keys across catalog, availability, staff, and orders so cross-brand contamination is impossible at the DB engine level. |
| **`outlet_operating_hours`** | `id UUID PK`, `outlet_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `day_of_week SMALLINT NOT NULL`, `open_time TIME NOT NULL`, `close_time TIME NOT NULL`, `is_closed BOOLEAN NOT NULL DEFAULT false` | `CHECK(day_of_week BETWEEN 0 AND 6)`, `CHECK(close_time > open_time)`, `UNIQUE(outlet_id, day_of_week)`. Replaces hardcoded `6 AM – 11:30 PM` client loops. |
| **`outlet_service_areas`** | `id UUID PK`, `outlet_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `area_name TEXT NOT NULL`, `pincode TEXT`, `delivery_fee_override_paise BIGINT`, `min_order_paise BIGINT NOT NULL DEFAULT 0`, `eta_min INT NOT NULL DEFAULT 25`, `eta_max INT NOT NULL DEFAULT 35`, `is_active BOOLEAN DEFAULT true` | Composite FK `(outlet_id, brand_id) -> outlets(id, brand_id)`. Replaces hardcoded `deliveryZones` in RN `restaurantInfo.ts`. |

### Module C: Catalog & Media (Strictly Brand-Scoped)

| Table | Columns & Types | Constraints, Indexes & Integrity Rules |
| :--- | :--- | :--- |
| **`categories`** | `id UUID PK`, `brand_id UUID NOT NULL`, `slug TEXT NOT NULL`, `name TEXT NOT NULL`, `hindi_name TEXT`, `tagline TEXT`, `image_url TEXT`, `sort_order INT NOT NULL DEFAULT 0`, `is_active BOOLEAN NOT NULL DEFAULT true`, `deleted_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | `UNIQUE(brand_id, slug)`, `UNIQUE(id, brand_id)`. Ensures TBH categories never leak into Bawaal or Crave It. |
| **`products`** | `id UUID PK`, `brand_id UUID NOT NULL`, `category_id UUID NOT NULL`, `sku TEXT NOT NULL`, `name TEXT NOT NULL`, `slug TEXT NOT NULL`, `description TEXT`, `heritage_story TEXT`, `is_veg BOOLEAN NOT NULL`, `is_spicy BOOLEAN DEFAULT false`, `spice_level SMALLINT CHECK (spice_level BETWEEN 0 AND 3)`, `is_bestseller BOOLEAN DEFAULT false`, `is_chef_special BOOLEAN DEFAULT false`, `is_combo BOOLEAN DEFAULT false`, `pieces_label TEXT`, `prep_time_mins INT DEFAULT 20`, `calories_label TEXT`, `sort_order INT DEFAULT 0`, `is_active BOOLEAN DEFAULT true`, `deleted_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | **`UNIQUE(brand_id, sku)`**, **`UNIQUE(id, brand_id)`**, Composite FK `(category_id, brand_id) -> categories(id, brand_id)`. Prevents assigning a Bawaal product to a TBH category. |
| **`product_variants`** | `id UUID PK`, `product_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `portion_key TEXT NOT NULL`, `label TEXT NOT NULL`, `price_paise BIGINT NOT NULL CHECK (price_paise >= 0)`, `original_price_paise BIGINT`, `is_default BOOLEAN DEFAULT false`, `is_active BOOLEAN DEFAULT true` | `UNIQUE(product_id, portion_key)`, `UNIQUE(id, product_id, brand_id)`, Composite FK `(product_id, brand_id) -> products(id, brand_id)`. Replaces `halfPrice`/`fullPrice` & Mon/Thu combo checks cleanly. |
| **`product_addon_groups`** | `id UUID PK`, `brand_id UUID NOT NULL`, `name TEXT NOT NULL`, `min_select INT NOT NULL DEFAULT 0`, `max_select INT NOT NULL DEFAULT 1`, `is_required BOOLEAN GENERATED ALWAYS AS (min_select > 0) STORED` | Brand-scoped modifier groups (e.g., Bawaal `Style: Steamed/Crispy/Tandoori`, CraveIt `Crust`, TBH `Extra Raita/Salan`). Join table `product_addon_group_links(product_id, addon_group_id, brand_id)` links groups to products with composite brand FK. |
| **`product_addons`** | `id UUID PK`, `addon_group_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `name TEXT NOT NULL`, `price_delta_paise BIGINT NOT NULL DEFAULT 0 CHECK (price_delta_paise >= 0)`, `is_veg BOOLEAN NOT NULL DEFAULT true`, `is_default BOOLEAN DEFAULT false`, `is_active BOOLEAN DEFAULT true` | Composite FK `(addon_group_id, brand_id) -> product_addon_groups(id, brand_id)`. |
| **`product_images`** | `id UUID PK`, `product_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `storage_path TEXT NOT NULL`, `public_url TEXT NOT NULL`, `alt_text TEXT`, `is_primary BOOLEAN DEFAULT false`, `sort_order INT DEFAULT 0` | Stores Supabase Storage paths (`menu-media/{brand_slug}/{product_id}/...`) rather than third-party Netlify/Vercel/Pexels links. One primary partial unique index `UNIQUE(product_id) WHERE is_primary = true`. |

### Module D: Outlet-Isolated Availability & Inventory

| Table | Columns & Types | Constraints, Indexes & Integrity Rules |
| :--- | :--- | :--- |
| **`outlet_product_inventory`** | `id UUID PK`, `outlet_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `product_id UUID NOT NULL`, `stock_qty NUMERIC(10,3)`, `low_stock_threshold NUMERIC(10,3)`, `auto_sold_out_enabled BOOLEAN DEFAULT false`, `updated_at TIMESTAMPTZ` | `UNIQUE(outlet_id, product_id)`. Composite FKs to `outlets(id, brand_id)` and `products(id, brand_id)` enforce **outlet belongs to same brand as product**. |
| **`outlet_product_availability`** | `outlet_id UUID NOT NULL`, `product_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `is_available BOOLEAN NOT NULL DEFAULT true`, `manual_status stock_status NOT NULL DEFAULT 'in_stock'`, `price_override_paise BIGINT CHECK (price_override_paise >= 0)`, `reason TEXT`, `updated_by UUID NULL`, `updated_at TIMESTAMPTZ NOT NULL` | `PK(outlet_id, product_id)`. Composite FKs guarantee that marking `Paneer Tikka` sold out at `Outlet A` mathematically **cannot** mutate `Outlet B` or another brand. |
| **`sold_out_records`** | `id UUID PK`, `outlet_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `product_id UUID NOT NULL`, `previous_available BOOLEAN NOT NULL`, `new_available BOOLEAN NOT NULL`, `manual_status stock_status NOT NULL`, `reason TEXT`, `changed_by UUID NULL`, `changed_at TIMESTAMPTZ NOT NULL DEFAULT now()` | Append-only historical log powering Admin audit & automated availability analytics. |

### Module E: Customers, Addresses, Favorites & Loyalty

| Table | Columns & Types | Constraints, Indexes & Integrity Rules |
| :--- | :--- | :--- |
| **`customers`** | `id UUID PK`, `auth_user_id UUID UNIQUE`, `phone TEXT UNIQUE NOT NULL`, `full_name TEXT`, `email TEXT`, `paid_orders_count INT NOT NULL DEFAULT 0 CHECK (paid_orders_count >= 0)`, `free_rewards_claimed INT NOT NULL DEFAULT 0 CHECK (free_rewards_claimed >= 0)`, `is_active BOOLEAN DEFAULT true`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | Shared patron record across TBH, Bawaal, CraveIt websites + RN App (`8+1` reward progress is computed server-side from verified paid orders, never trusted from client `AsyncStorage`). |
| **`customer_addresses`** | `id UUID PK`, `customer_id UUID NOT NULL`, `label TEXT NOT NULL`, `recipient_name TEXT NOT NULL`, `phone TEXT NOT NULL`, `address_line TEXT NOT NULL`, `area TEXT NOT NULL`, `city TEXT NOT NULL DEFAULT 'Lucknow'`, `landmark TEXT`, `pincode TEXT NOT NULL`, `latitude NUMERIC(9,6)`, `longitude NUMERIC(9,6)`, `is_default BOOLEAN DEFAULT false`, `deleted_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ` | Partial unique index `UNIQUE(customer_id) WHERE is_default = true AND deleted_at IS NULL`. |
| **`customer_favorites`** | `customer_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `product_id UUID NOT NULL`, `created_at TIMESTAMPTZ DEFAULT now()` | `PK(customer_id, product_id)`. Composite FK `(product_id, brand_id) -> products(id, brand_id)`. |

### Module F: Orders & Historical Snapshots

| Table | Columns & Types | Constraints, Indexes & Integrity Rules |
| :--- | :--- | :--- |
| **`orders`** | `id UUID PK`, `order_number TEXT UNIQUE NOT NULL`, `order_token UUID UNIQUE NOT NULL DEFAULT gen_random_uuid()`, `idempotency_key TEXT UNIQUE NOT NULL`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `customer_id UUID NULL`, `brand_name_snapshot TEXT NOT NULL`, `outlet_name_snapshot TEXT NOT NULL`, `customer_name TEXT NOT NULL`, `customer_phone TEXT NOT NULL`, `customer_email TEXT`, `fulfillment_type fulfillment_type NOT NULL`, `takeaway_slot TEXT`, `delivery_address_snapshot JSONB`, `delivery_instruction TEXT`, `subtotal_paise BIGINT NOT NULL`, `addon_total_paise BIGINT NOT NULL DEFAULT 0`, `delivery_fee_paise BIGINT NOT NULL DEFAULT 0`, `tax_paise BIGINT NOT NULL DEFAULT 0`, `discount_paise BIGINT NOT NULL DEFAULT 0`, `total_paise BIGINT NOT NULL`, `applied_offer_id UUID NULL`, `is_loyalty_free_order BOOLEAN NOT NULL DEFAULT false`, `payment_method payment_provider NOT NULL`, `payment_status payment_status NOT NULL DEFAULT 'pending'`, `order_status order_status NOT NULL DEFAULT 'pending'`, `placed_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` | Composite FK `(outlet_id, brand_id) -> outlets(id, brand_id)`. **`UNIQUE(id, brand_id, outlet_id)`** ensures line items/history/payments cannot drift across brands/outlets. `total_paise >= 0`, `CHECK(total_paise = GREATEST(0, subtotal_paise + addon_total_paise + delivery_fee_paise + tax_paise - discount_paise))`. Replaces MongoDB `Order`. |
| **`order_items`** | `id UUID PK`, `order_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `product_id UUID NULL`, `variant_id UUID NULL`, `sku_snapshot TEXT NOT NULL`, `product_name_snapshot TEXT NOT NULL`, `variant_label_snapshot TEXT NOT NULL`, `is_veg_snapshot BOOLEAN NOT NULL`, `unit_price_paise BIGINT NOT NULL`, `quantity INT NOT NULL CHECK (quantity > 0)`, `line_total_paise BIGINT NOT NULL` | **Immutable purchase snapshot**: preserves exact product name, SKU, portion label, and unit price at order time. Old orders NEVER join/recompute from live `product_variants.price_paise`. |
| **`order_item_addons`** | `id UUID PK`, `order_item_id UUID NOT NULL`, `addon_id UUID NULL`, `addon_group_snapshot TEXT NOT NULL`, `addon_name_snapshot TEXT NOT NULL`, `unit_price_delta_paise BIGINT NOT NULL`, `quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0)` | Preserves selected add-ons/styles (`Tandoori`, `Extra Cheese`) and prices at time of purchase. |
| **`order_status_history`** | `id UUID PK`, `order_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `from_status order_status`, `to_status order_status NOT NULL`, `changed_by UUID NULL`, `actor_label TEXT NOT NULL`, `note TEXT`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` | Composite FK `(order_id, brand_id, outlet_id) -> orders`. Append-only state timeline. |

### Module G: Brand-Isolated Payments, Refunds & Webhooks

| Table | Columns & Types | Constraints, Indexes & Integrity Rules |
| :--- | :--- | :--- |
| **`brand_payment_settings`** | `id UUID PK`, `brand_id UUID NOT NULL`, `provider payment_provider NOT NULL`, `public_key_id TEXT NOT NULL`, `secret_env_alias TEXT NOT NULL`, `webhook_secret_env_alias TEXT NOT NULL`, `cod_enabled BOOLEAN DEFAULT true`, `upi_enabled BOOLEAN DEFAULT true`, `card_enabled BOOLEAN DEFAULT true`, `is_live_mode BOOLEAN DEFAULT false`, `is_active BOOLEAN DEFAULT true`, `updated_at TIMESTAMPTZ` | `UNIQUE(brand_id, provider)`. **Never stores raw `key_secret` or webhook secrets in readable columns** — references server environment/Vault secret aliases (`RAZORPAY_SECRET_TBH`, `RAZORPAY_SECRET_BAWAAL`, etc.). |
| **`payment_transactions`** | `id UUID PK`, `order_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `provider payment_provider NOT NULL`, `provider_order_id TEXT`, `provider_payment_id TEXT UNIQUE`, `amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0)`, `currency TEXT NOT NULL DEFAULT 'INR'`, `status payment_status NOT NULL`, `signature_verified BOOLEAN NOT NULL DEFAULT false`, `raw_status_meta JSONB`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` | `UNIQUE(provider_payment_id)` guarantees **strict payment idempotency** (fixes legacy MongoDB double-order risk). Raw Razorpay HMAC signatures never returned to client APIs. |
| **`refunds`** | `id UUID PK`, `payment_transaction_id UUID NOT NULL`, `order_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `provider_refund_id TEXT UNIQUE`, `amount_paise BIGINT NOT NULL CHECK (amount_paise > 0)`, `reason TEXT NOT NULL`, `status refund_status NOT NULL DEFAULT 'requested'`, `initiated_by UUID NOT NULL`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | `CHECK(amount_paise > 0)`. Server checks `SUM(succeeded refunds) <= payment_transactions.amount_paise`. |
| **`payment_webhook_events`** | `id UUID PK`, `provider payment_provider NOT NULL`, `brand_id UUID NULL`, `webhook_event_id TEXT UNIQUE NOT NULL`, `event_type TEXT NOT NULL`, `signature_valid BOOLEAN NOT NULL`, `payload JSONB NOT NULL`, `processed_at TIMESTAMPTZ`, `processing_error TEXT`, `received_at TIMESTAMPTZ NOT NULL DEFAULT now()` | Ensures at-most-once webhook replay handling when Razorpay retries webhook deliveries. |

### Module H: Independent Global Offers

| Table | Columns & Types | Constraints, Indexes & Integrity Rules |
| :--- | :--- | :--- |
| **`offers`** | `id UUID PK`, `internal_code TEXT UNIQUE NOT NULL`, `name TEXT NOT NULL`, `description TEXT`, `offer_type offer_type NOT NULL`, `discount_kind discount_kind NOT NULL`, `discount_value NUMERIC(10,2) NOT NULL CHECK (discount_value >= 0)`, `max_discount_cap_paise BIGINT CHECK (max_discount_cap_paise >= 0)`, `min_order_paise BIGINT NOT NULL DEFAULT 0`, `all_brands BOOLEAN NOT NULL DEFAULT false`, `all_outlets_per_selected_brand BOOLEAN NOT NULL DEFAULT true`, `all_products BOOLEAN NOT NULL DEFAULT true`, `first_order_only BOOLEAN NOT NULL DEFAULT false`, `is_stackable BOOLEAN NOT NULL DEFAULT false`, `max_total_uses INT`, `max_uses_per_customer INT DEFAULT 1`, `current_uses INT NOT NULL DEFAULT 0`, `start_at TIMESTAMPTZ NOT NULL`, `end_at TIMESTAMPTZ NOT NULL`, `daily_start_time TIME`, `daily_end_time TIME`, `active_weekdays SMALLINT[] DEFAULT '{0,1,2,3,4,5,6}'`, `status offer_status NOT NULL DEFAULT 'draft'`, `created_by UUID`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | Completely independent of any active brand/outlet selection. `CHECK (end_at > start_at)`. Percentage offers enforce `CHECK (discount_kind <> 'percentage' OR discount_value <= 100)`. |
| **`offer_brand_targets`** | `offer_id UUID NOT NULL`, `brand_id UUID NOT NULL` | `PK(offer_id, brand_id)`. Used when `offers.all_brands = false`. |
| **`offer_outlet_targets`** | `offer_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `mode target_mode NOT NULL DEFAULT 'include'` | `PK(offer_id, outlet_id)`. Composite FK `(outlet_id, brand_id) -> outlets`. Supports both outlet inclusions AND outlet-specific exclusions! |
| **`offer_product_targets`** | `id UUID PK`, `offer_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `category_id UUID NULL`, `product_id UUID NULL`, `mode target_mode NOT NULL DEFAULT 'include'` | `CHECK ((category_id IS NOT NULL AND product_id IS NULL) OR (category_id IS NULL AND product_id IS NOT NULL))`. Composite FKs ensure category/product belongs to `brand_id`. |
| **`offer_redemptions`** | `id UUID PK`, `offer_id UUID NOT NULL`, `order_id UUID UNIQUE NOT NULL`, `customer_id UUID`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `discount_granted_paise BIGINT NOT NULL CHECK (discount_granted_paise >= 0)`, `redeemed_at TIMESTAMPTZ NOT NULL DEFAULT now()` | `UNIQUE(order_id)` prevents applying the same redemption twice to one order; enables atomic per-customer and global usage limit enforcement. |

### Module I: Operations, Kitchen Printers & Auditing

| Table | Columns & Types | Constraints, Indexes & Integrity Rules |
| :--- | :--- | :--- |
| **`staff`** | `id UUID PK`, `user_id UUID NULL`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `full_name TEXT NOT NULL`, `phone TEXT NOT NULL`, `designation TEXT NOT NULL`, `shift_label TEXT`, `is_active BOOLEAN DEFAULT true`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | Composite FK `(outlet_id, brand_id) -> outlets(id, brand_id)`. |
| **`notifications`** | `id UUID PK`, `recipient_user_id UUID NULL`, `customer_id UUID NULL`, `brand_id UUID NULL`, `outlet_id UUID NULL`, `channel TEXT NOT NULL` (`'in_app' | 'email' | 'push'`), `category TEXT NOT NULL`, `title TEXT NOT NULL`, `body TEXT NOT NULL`, `is_read BOOLEAN DEFAULT false`, `created_at TIMESTAMPTZ DEFAULT now()` | Strictly scoped to `recipient_user_id` or `customer_id`. |
| **`audit_logs`** | `id UUID PK`, `actor_user_id UUID NULL`, `actor_role TEXT`, `action TEXT NOT NULL`, `target_table TEXT NOT NULL`, `target_id TEXT NOT NULL`, `brand_id UUID NULL`, `outlet_id UUID NULL`, `before_data JSONB`, `after_data JSONB`, `ip_address INET`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` | **Immutable**: `BEFORE UPDATE OR DELETE` trigger raises an exception blocking tampering. |
| **`printer_jobs`** | `id UUID PK`, `order_id UUID NOT NULL`, `brand_id UUID NOT NULL`, `outlet_id UUID NOT NULL`, `station_key TEXT`, `status printer_job_status NOT NULL DEFAULT 'queued'`, `attempts INT NOT NULL DEFAULT 0`, `last_error TEXT`, `payload_snapshot JSONB NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `dispatched_at TIMESTAMPTZ`, `printed_at TIMESTAMPTZ` | Replaces legacy boolean `Order.printed`. Enables durable retry tracking, manual admin reprint triggers, and multi-brand header formatting (`TBH` / `BAWAAAL FOOD` / `CRAVE IT`) from `payload_snapshot`. |

---

## 3. Indexing & Performance Strategy

- Foreign keys indexed across all child tables (`brand_id`, `outlet_id`, `order_id`, `product_id`, `customer_id`).
- Composite operational indexes:
  - `idx_orders_outlet_status_placed` on `orders(outlet_id, order_status, placed_at DESC)` — powers Admin queue & Kitchen display.
  - `idx_orders_customer_placed` on `orders(customer_id, placed_at DESC)` — powers Mobile/Web "My Orders".
  - `idx_printer_jobs_queue` partial index on `printer_jobs(outlet_id, created_at ASC) WHERE status IN ('queued', 'dispatched')` — powers sub-5ms printer polling.
  - `idx_avail_outlet_soldout` on `outlet_product_availability(outlet_id, is_available)` — powers storefront menu hydration & reorder validation.
  - `idx_offers_active_window` partial index on `offers(status, start_at, end_at) WHERE status IN ('active', 'scheduled')`.
