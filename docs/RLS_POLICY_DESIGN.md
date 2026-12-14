# Phase 1 — Row Level Security (RLS) Policy Design

**Security Guarantee:** Enable Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) on **every** application table in `public`. Direct client access (Supabase Auth JWT from Admin PWA or Customer App) cannot read or mutate rows outside its strict authorization envelope. Server-only secrets remain unreadable (`REVOKE ALL` from `anon` and `authenticated`).

---

## 1. Authoritative RLS Helper Functions (`SECURITY DEFINER`, `search_path = public, auth`)

All helpers read exclusively from `auth.uid()`, `user_brand_access`, `user_outlet_access`, `role_permissions`, and `customers` — never from JWT `user_metadata` or client headers:

1. `is_super_admin()`: Returns `true` iff `user_brand_access` has active row for `auth.uid()` with role `'super_admin'` and `is_all_brands = true`.
2. `has_permission(p_code TEXT)`: Returns `true` if `is_super_admin()` OR an active `user_brand_access` / `user_outlet_access` grant maps via `role_permissions` to `p_code`.
3. `can_access_brand(p_brand_id UUID)`: Returns `true` if `is_super_admin()`, OR active `user_brand_access` row with `is_all_brands = true` or `brand_id = p_brand_id`, OR active `user_outlet_access` row for `brand_id = p_brand_id`.
4. `can_access_outlet(p_outlet_id UUID)`: Returns `true` if `is_super_admin()`, OR active `user_brand_access` covering the outlet's `brand_id`, OR active `user_outlet_access` matching `outlet_id = p_outlet_id`.
5. `is_customer_owner(p_customer_id UUID)`: Returns `true` iff `EXISTS (SELECT 1 FROM customers c WHERE c.id = p_customer_id AND c.auth_user_id = auth.uid())`.

---

## 2. Complete Table-by-Table RLS Access Matrix

| Table Group | `anon` (Public) | `customer` (`authenticated`) | `kitchen_staff` | `outlet_manager` | `brand_admin` | `offer_manager` | `super_admin` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`profiles`** | None | `SELECT`/`UPDATE` own row (`auth_user_id = auth.uid()`) | Same own row | Same own row | `SELECT` brand staff + own | Own row | `ALL` |
| **`roles`, `permissions`, `role_permissions`** | None | None | `SELECT` | `SELECT` | `SELECT` | `SELECT` | `ALL` |
| **`user_brand_access`, `user_outlet_access`** | None | None | `SELECT` own | `SELECT` own | `SELECT` brand grants (no `super_admin` edit) | `SELECT` own | `ALL` |
| **`brands`, `outlets`, `outlet_operating_hours`, `outlet_service_areas`** | `SELECT` where `is_active = true AND deleted_at IS NULL` | Same public `SELECT` | `SELECT` assigned | `SELECT`/`UPDATE` hours for assigned `outlet_id` | `SELECT`/`UPDATE` own `brand_id` | `SELECT` all active | `ALL` |
| **`categories`, `products`, `product_variants`, `product_addon_*`, `product_images`** | `SELECT` active non-deleted rows | `SELECT` active non-deleted rows | `SELECT` brand catalog | `SELECT` brand catalog | `ALL` within `can_access_brand(brand_id)` | `SELECT` for offer target picker | `ALL` |
| **`outlet_product_availability`** | `SELECT` (storefront live availability check) | `SELECT` | `SELECT`/`UPDATE` where `can_access_outlet(outlet_id)` & `availability:manage` | `ALL` within `can_access_outlet(outlet_id)` | `ALL` within `can_access_brand(brand_id)` | None | `ALL` |
| **`outlet_product_inventory`, `sold_out_records`** | None | None | `SELECT`/`INSERT` (`sold_out_records` only on toggle) for assigned `outlet_id` | `SELECT`/`INSERT`/`UPDATE` assigned `outlet_id` | `SELECT`/`UPDATE` assigned `brand_id` | None | `ALL` |
| **`customers`** | None | `SELECT`/`UPDATE` own (`auth_user_id = auth.uid()`); loyalty/counters read-only! | None | `SELECT` patrons of outlet's orders | `SELECT` patrons of brand's orders | None | `ALL` |
| **`customer_addresses`, `customer_favorites`** | None | `ALL` where `is_customer_owner(customer_id)` | None | `SELECT` address on active order | `SELECT` | None | `ALL` |
| **`orders`, `order_items`, `order_item_addons`** | **None** | `SELECT` where `is_customer_owner(customer_id)` (inserts MUST go via Express / verified RPC!) | `SELECT` where `can_access_outlet(outlet_id)` | `SELECT` where `can_access_outlet(outlet_id)` | `SELECT` where `can_access_brand(brand_id)` | None | `ALL` |
| **`order_status_history`** | None | `SELECT` for own orders | `SELECT` (mutations via `transition_order_status` RPC/Express) | `SELECT` (mutations via RPC/Express) | `SELECT` (mutations via RPC/Express) | None | `SELECT` (immutable log) |
| **`brand_payment_settings`** | None (Express exposes safe `public_key_id` via config API) | `SELECT` public fields only? Recommended: **Express config endpoint only** | None | `SELECT` non-secret flags | `SELECT`/`UPDATE` non-secret flags for `brand_id` | None | `ALL` |
| **`payment_transactions`, `refunds`** | None | `SELECT` safe `payment_status` fields for own `order_id` (`signature`/meta omitted via column/API) | None | `SELECT` summary (`outlet_id`) | `SELECT` brand (`refund` mutations via Express) | None | `ALL` (mutations via `service_role`/Express) |
| **`payment_webhook_events`** | **REVOKE ALL** | **REVOKE ALL** | **REVOKE ALL** | **REVOKE ALL** | **REVOKE ALL** | **REVOKE ALL** | `SELECT` diagnostics only (`service_role` inserts) |
| **`offers`** | `SELECT` where `status = 'active'` and within date/time window | `SELECT` active valid offers | `SELECT` active | `SELECT` active | `ALL` if single-brand scoped to own `brand_id` | `ALL` (`offers:manage`, independent of outlet selection!) | `ALL` |
| **`offer_brand_targets`, `offer_outlet_targets`, `offer_product_targets`** | `SELECT` for active offers | `SELECT` for active offers | `SELECT` | `SELECT` | `ALL` when offer targets only their `brand_id` | `ALL` | `ALL` |
| **`offer_redemptions`** | None | `SELECT` own redemptions | None | None | `SELECT` where `can_access_brand(brand_id)` | `SELECT` aggregate / redemptions (`offers:manage`) | `ALL` |
| **`staff`, `notifications`** | None | `notifications`: `SELECT`/`UPDATE(is_read)` where `customer_id` matches | `notifications`: own `SELECT`/`UPDATE` | `staff`: `ALL` own `outlet_id`; `notifications`: own | `ALL` within `brand_id` | Own notifications | `ALL` |
| **`printer_jobs`** | None | None | `SELECT` assigned `outlet_id` | `SELECT` assigned `outlet_id` | `SELECT` assigned `brand_id` | None | `ALL` (`service_role` / Express drives writes) |
| **`audit_logs`** | **REVOKE WRITE** | None | None | `SELECT` assigned `outlet_id` | `SELECT` assigned `brand_id` | `SELECT` where `target_table = 'offers'` | `SELECT` all (immutable) |

---

## 3. Protection Against Tampered Client Values

1. **Direct Client Writes Blocked on Financial & Counter Tables**: Even authenticated customers cannot `INSERT`/`UPDATE` rows directly on `orders`, `order_items`, `payment_transactions`, `refunds`, `offer_redemptions`, or `customers.paid_orders_count`. Every checkout & payment finalization executes through the central Express backend calling `SECURITY DEFINER` / `service_role`-gated PostgreSQL transactions.
2. **Column-Level & Trigger Guards**: On `customers`, a `BEFORE UPDATE` trigger prevents authenticated customers from altering `paid_orders_count` or `free_rewards_claimed`.
3. **Storage Bucket Policies (`Supabase Storage`)**:
   - `menu-media` & `offer-banners`: Public `SELECT` (read-only CDN), `INSERT/UPDATE/DELETE` permitted exclusively to `super_admin`, `brand_admin` (path prefixed by `{brand_slug}/`), or `offer_manager` (`offers/`).
