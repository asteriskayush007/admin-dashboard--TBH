# Phase 1 — Database Relationships & ER Diagrams

This document defines the relational integrity model preventing cross-brand leakage, outlet availability bleed, price tampering, and disconnected audit/print trails across all 5 projects.

---

## 1. Entity-Relationship Diagram: Core Tenancy, Catalog & Availability

```mermaid
erDiagram
    BRANDS ||--o{ OUTLETS : "owns (1:N)"
    BRANDS ||--o{ CATEGORIES : "owns (1:N)"
    BRANDS ||--o{ PRODUCTS : "owns (1:N)"
    BRANDS ||--o{ PRODUCT_ADDON_GROUPS : "owns (1:N)"

    OUTLETS ||--o{ OUTLET_OPERATING_HOURS : "schedules (1:7)"
    OUTLETS ||--o{ OUTLET_SERVICE_AREAS : "delivers to (1:N)"
    OUTLETS ||--o{ OUTLET_PRODUCT_INVENTORY : "tracks stock (1:N)"
    OUTLETS ||--o{ OUTLET_PRODUCT_AVAILABILITY : "controls sold-out (1:N)"

    CATEGORIES ||--o{ PRODUCTS : "groups (brand match FK)"
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "sizes/prices (1:N)"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "media (1:N)"
    PRODUCTS ||--o{ OUTLET_PRODUCT_AVAILABILITY : "per-outlet state (1:N)"
    PRODUCTS ||--o{ OUTLET_PRODUCT_INVENTORY : "per-outlet stock (1:N)"
    OUTLETS ||--o{ SOLD_OUT_RECORDS : "logs toggle (1:N)"
    PRODUCTS ||--o{ SOLD_OUT_RECORDS : "subject of (1:N)"

    PRODUCT_ADDON_GROUPS ||--o{ PRODUCT_ADDONS : "contains (1:N)"
    PRODUCTS ||--o{ PRODUCT_ADDON_GROUP_LINKS : "links (M:N)"
    PRODUCT_ADDON_GROUPS ||--o{ PRODUCT_ADDON_GROUP_LINKS : "linked (M:N)"
```

---

## 2. Entity-Relationship Diagram: Identity, Orders, Payments & Printer Queue

```mermaid
erDiagram
    PROFILES ||--o{ USER_BRAND_ACCESS : "has brand grants"
    PROFILES ||--o{ USER_OUTLET_ACCESS : "has outlet grants"
    ROLES ||--o{ USER_BRAND_ACCESS : "scopes"
    ROLES ||--o{ USER_OUTLET_ACCESS : "scopes"
    ROLES ||--o{ ROLE_PERMISSIONS : "grants"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "assigned to"

    CUSTOMERS ||--o{ CUSTOMER_ADDRESSES : "saves (1:N)"
    CUSTOMERS ||--o{ CUSTOMER_FAVORITES : "favorites (1:N)"
    CUSTOMERS ||--o{ ORDERS : "places (1:N)"

    BRANDS ||--o{ ORDERS : "receives (1:N)"
    OUTLETS ||--o{ ORDERS : "fulfills (1:N)"
    ORDERS ||--|{ ORDER_ITEMS : "snapshots (1:N)"
    ORDER_ITEMS ||--o{ ORDER_ITEM_ADDONS : "addon snapshots (0:N)"
    ORDERS ||--|{ ORDER_STATUS_HISTORY : "audit timeline (1:N)"

    BRANDS ||--o{ BRAND_PAYMENT_SETTINGS : "gateway config (1:N)"
    ORDERS ||--o{ PAYMENT_TRANSACTIONS : "settled by (1:N)"
    PAYMENT_TRANSACTIONS ||--o{ REFUNDS : "refunded by (0:N)"
    BRANDS ||--o{ PAYMENT_WEBHOOK_EVENTS : "webhook log (0:N)"

    ORDERS ||--o{ PRINTER_JOBS : "kitchen tickets (1:N)"
    OUTLETS ||--o{ STAFF : "employs (1:N)"
    BRANDS ||--o{ AUDIT_LOGS : "records (0:N)"
```

---

## 3. Entity-Relationship Diagram: Independent Global Offers

```mermaid
erDiagram
    OFFERS ||--o{ OFFER_BRAND_TARGETS : "targets brands (0:N)"
    OFFERS ||--o{ OFFER_OUTLET_TARGETS : "includes/excludes outlets (0:N)"
    OFFERS ||--o{ OFFER_PRODUCT_TARGETS : "targets categories/dishes (0:N)"
    OFFERS ||--o{ OFFER_REDEMPTIONS : "redeemed via (0:N)"

    BRANDS ||--o{ OFFER_BRAND_TARGETS : "eligible"
    OUTLETS ||--o{ OFFER_OUTLET_TARGETS : "scoped"
    CATEGORIES ||--o{ OFFER_PRODUCT_TARGETS : "optional category target"
    PRODUCTS ||--o{ OFFER_PRODUCT_TARGETS : "optional dish target"

    ORDERS ||--o| OFFER_REDEMPTIONS : "applies max 1 redemption per order_id (or stackable rules)"
    CUSTOMERS ||--o{ OFFER_REDEMPTIONS : "tracks per-customer limit"
```

---

## 4. Composite Foreign Key Guarantees (Cross-Brand & Cross-Outlet Isolation)

Standard single-column FKs (`outlet_id -> outlets.id`) allow accidental bugs where an `Outlet A (TBH)` record points to a `Bawaal Product`. This schema uses **composite unique keys + composite foreign keys** to make isolation mathematically unbreakable at the database layer:

| Parent Composite Unique Key | Child Composite Foreign Key | Guaranteed Invariant |
| :--- | :--- | :--- |
| `outlets(id, brand_id)` | `categories` -> `brands`; `products(category_id, brand_id) -> categories(id, brand_id)` | A dish can **never** belong to a category of another brand. |
| `outlets(id, brand_id)` & `products(id, brand_id)` | `outlet_product_availability(outlet_id, brand_id)` & `(product_id, brand_id)` | A Crave It product can **never** have availability rows inside a TBH outlet, and toggling Sold Out for `(outlet_A, product_X)` touches only that exact row. |
| `outlets(id, brand_id)` | `user_outlet_access(outlet_id, brand_id) -> outlets(id, brand_id)` | An Operator cannot be granted access to an outlet paired with a mismatched `brand_id`. |
| `orders(id, brand_id, outlet_id)` | `order_status_history`, `payment_transactions`, `refunds`, `printer_jobs` | Payment records, refunds, status transitions, and printer jobs can **never** cross brands or outlets away from their parent order. |
| `offer_brand_targets(offer_id, brand_id)` | `offer_outlet_targets(offer_id, brand_id)` | An offer cannot target an outlet of a brand unless that brand is targeted (or `all_brands = true` rule validates). |

---

## 5. Referential Action Rules (`ON DELETE` / Retention)

- **Historical Financial & Order Integrity (`RESTRICT` / Snapshot Preservation)**:
  - Deleting a catalog `product`, `variant`, or `addon` NEVER cascades to `order_items` or `order_item_addons` (`product_id` / `variant_id` use `ON DELETE SET NULL`, while `*_snapshot` columns remain `NOT NULL`).
  - Financial and operational ledgers (`orders`, `payment_transactions`, `refunds`, `offer_redemptions`, `audit_logs`) disallow hard deletion (`ON DELETE RESTRICT` + immutability triggers on `audit_logs` and `order_status_history`).
- **Soft Deletion (`deleted_at TIMESTAMPTZ`)**:
  - Applied to `brands`, `outlets`, `categories`, `products`, and `customer_addresses` so archived menus and past customer addresses never corrupt historic order reports.
