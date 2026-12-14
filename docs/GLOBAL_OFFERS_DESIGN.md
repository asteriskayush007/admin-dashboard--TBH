# Phase 1 — Independent Global Offers & Loyalty Engine Design

**Core Requirement:** Global Offers (`offers`) operate as an **independent cross-brand domain** in both Admin Dashboard and Database Architecture — accessible without selecting an outlet workspace, while enforcing strict brand/outlet/product isolation rules during customer checkout validation.

---

## 1. Offer Targeting Model

```
offers
 ├── all_brands = true               -> Eligible across TBH, The Bawaal Food, and Crave It
 └── all_brands = false
      └── offer_brand_targets        -> Only explicit brand_ids (e.g., TBH + Bawaal, excluding Crave It)
           ├── all_outlets_per_selected_brand = true  (optional offer_outlet_targets mode='exclude')
           └── all_outlets_per_selected_brand = false (requires offer_outlet_targets mode='include')
                └── all_products = false
                     └── offer_product_targets (category_id XOR product_id, mode='include'|'exclude')
```

### Targeting Guarantee
- An offer targeting `TBH` can **never** accidentally apply to a `BawaalFood4` or `CraveIt` cart, because checkout validation explicitly asserts:
  1. `offers.all_brands = true` **OR** `(offer_id, cart.brand_id) IN offer_brand_targets`.
  2. Outlet check: If `offer_outlet_targets` contains an `'exclude'` row for `cart.outlet_id` -> **Ineligible**. If `all_outlets_per_selected_brand = false`, `cart.outlet_id` MUST appear with `mode = 'include'`.
  3. Product/Category check (when `all_products = false`): Only cart line items matching included `product_id` or `category_id` (and not excluded by `mode = 'exclude'`) contribute to eligible `qualifying_subtotal_paise`!

---

## 2. Supported Discount Mechanics

| `discount_kind` | Calculation Formula (Integer Paise) | Examples from Audited Apps |
| :--- | :--- | :--- |
| **`percentage`** | `ROUND(qualifying_subtotal_paise * discount_value / 100.0)` capped by `LEAST(raw_discount, COALESCE(max_discount_cap_paise, raw_discount))` | CraveIt `BAWAAL50` (`50%`, cap `₹100`), TBH `ROYAL50`, `PEHLAPYAR` (`40%`, cap `₹120`) |
| **`flat`** | `LEAST(ROUND(discount_value * 100), qualifying_subtotal_paise)` | `CHATORA75` (`₹75`), `MEETHA60` (`₹60`), `DUMFEAST` (`₹150`) |
| **`bogo`** (Buy One Get One / Free Delivery / Item Deal) | For every 2 eligible targeted units (`FLOOR(eligible_qty / 2)`), discounts the lowest-priced qualifying unit(s) up to `max_discount_cap_paise` (or waives delivery fee when tagged as free-delivery promo) | Future BOGO Biryani/Momo deals + `MUFTKHOR` / `FREESHIP` / `WOKFREE` migration |
| **`product_specific`** | Fixed or promotional unit override applied specifically to targeted `product_id`s on qualifying schedules | Replaces TBH's hardcoded Mon/Thu `Biryani + Coke Combo` (`₹99` vs `₹170`) cleanly via database `active_weekdays = '{1,4}'`! |

---

## 3. Validity Windows, Usage Limits & Restrictions

1. **Explicit Status Gate**: Only `offers.status = 'active'` can be redeemed. `draft`, `paused`, `scheduled`, `expired`, and `archived` are rejected immediately.
2. **Date, Time & Weekday Evaluation (`outlets.timezone`, default `'Asia/Kolkata'`)**:
   - `now() BETWEEN start_at AND end_at`
   - Local time-of-day (`(now() AT TIME ZONE outlet.timezone)::TIME`) between `daily_start_time` and `daily_end_time` (if set)
   - Local weekday (`EXTRACT(DOW FROM now() AT TIME ZONE outlet.timezone)::SMALLINT`) `= ANY(active_weekdays)`
3. **Minimum Order Value**: Evaluates total `subtotal_paise >= offers.min_order_paise` (or `qualifying_subtotal_paise` when product-scoped).
4. **First-Order Restriction (`first_order_only = true`)**: Requires authenticated customer with `0` non-cancelled orders in `orders` (replaces insecure promo-code-only `PEHLAPYAR` guessing).
5. **Global & Per-Customer Usage Limits**:
   - Total cap: `max_total_uses IS NULL OR current_uses < max_total_uses` (enforced inside transactional row lock `SELECT ... FOR UPDATE` on `offers` during order creation so concurrent bursts cannot over-redeem).
   - Per-customer cap: `SELECT COUNT(*) FROM offer_redemptions WHERE offer_id = $1 AND customer_id = $2 < max_uses_per_customer`.
6. **Stacking Rules (`is_stackable`)**:
   - By default (`is_stackable = false`), at most ONE promo offer may apply per order.
   - Furthermore, the **8+1 Free Loyalty Order** (`is_loyalty_free_order = true`, capping free order discount cleanly via server policy) does not stack with coupon redemptions unless explicitly marked stackable.

---

## 4. Server Checkout Verification Pipeline (`Express + PostgreSQL`)

```
Client Cart Quote / Checkout Request (brandSlug, outletId, items[], couponCode?, applyLoyaltyReward?)
   │
   ▼
1. Fetch active brand & open outlet (resolve timezone & fee rules)
   │
   ▼
2. Lock & price every (productId, variantId, addonIds[]) from PostgreSQL catalog + outlet availability
   │  └─ Reject HTTP 409 if any product is_available = false at outletId
   ▼
3. Evaluate 8+1 Loyalty Reward (if requested & customer verified)
   │  └─ Verify server customers.paid_orders_count % 9 = 8 under row lock
   ▼
4. Else if couponCode provided -> lock offer row -> validate:
   │  status='active' • date/time/weekday in outlet TZ • brand target • outlet include/exclude
   │  • product/category match • min_order_paise • first_order_only • global & per-customer caps
   ▼
5. Compute subtotal + addons + delivery_fee + tax - discount = total_paise (all BIGINT integer paise)
   │
   ▼
6. Persist orders, order_items, order_item_addons, offer_redemptions inside single ACID DB transaction
```
