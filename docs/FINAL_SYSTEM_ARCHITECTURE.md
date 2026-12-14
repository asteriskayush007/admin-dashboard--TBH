# Final Multi-Brand Food Ecosystem System Architecture

**Brands Supported:**
1. **TBH — The Biryani Heritage** (`slug: 'tbh'`, Pickup/Takeaway Web + Delivery RN)
2. **The Bawaal Food** (`slug: 'bawaal'`, Web + RN)
3. **Crave It** (`slug: 'crave-it'`, Web + RN)

**Release Architecture Principle:** Single centralized Node.js/Express API paired with a single Supabase PostgreSQL database, Supabase Auth, Supabase Storage, and Supabase Realtime — zero unnecessary microservices.

---

## 1. Platform Topology

```mermaid
flowchart TB
  subgraph Clients["Customer & Operator Clients (Public Anon / JWT Only)"]
    RN["React Native Mobile App (Expo ~58 / Router)"]
    TBH["TBH Web (Vite + React Router)"]
    BWL["Bawaal Food Web (Vite + React)"]
    CRV["Crave It Web (Vite + React)"]
    ADM["Admin Dashboard PWA (Vite + React + TanStack Query)"]
    PRT["Electron Kitchen Printers (Outlet-Scoped Socket.IO + API Key)"]
  end

  subgraph CentralAPI["Central Express Service (biryani-heritage-takeaway-website/backend/)"]
    GW["Helmet + CORS + Rate Limiters + Origin-to-Brand Lock"]
    AUTH["Supabase JWT Verifier + RBAC Permission & Brand/Outlet Scope"]
    BUS["Pricing Quote Engine + Idempotent OrderService + Razorpay Service + Offer Engine"]
    LEG["Legacy TBH Pickup Bridge (/api/orders/* -> PostgreSQL)"]
  end

  subgraph Supabase["Supabase Platform"]
    PG["PostgreSQL (12 SQL Migrations + Indexes + Triggers + Strict RLS)"]
    SAUTH["Supabase Auth (Phone OTP & Operator Passwords)"]
    SRT["Supabase Realtime (orders, availability, notifications)"]
    SST["Supabase Storage (brands, products, offers buckets)"]
  end

  RZP["Razorpay Payment Gateway (Per-Brand Credentials)"]

  RN & TBH & BWL & CRV & ADM --> GW --> AUTH --> BUS --> PG
  TBH --> LEG --> BUS
  PRT <-->|Outlet Rooms + x-printer-api-key| BUS
  BUS <-->|HMAC Verification & Webhooks| RZP
  Clients <-->|Public Key Login & Realtime JWT Channels| SAUTH & SRT
```

---

## 2. Database & Isolation Design

- **12 Versioned SQL Migrations (`admin-dashboard/supabase/migrations/202612120001`–`202612130012`):**
  - Core tenancy (`brands`, `outlets`, `outlet_operating_hours`, `outlet_service_areas`).
  - RBAC (`user_profiles`, `roles`, `permissions`, `role_permissions`, `user_assignments`).
  - Catalog & Per-Outlet Operations (`categories`, `products`, `product_variants`, `product_addon_groups`, `product_addons`, `outlet_product_inventory`, `outlet_product_availability`, `sold_out_records`).
  - Customers, Loyalty & Orders (`customers`, `customer_addresses`, `customer_favorites`, `orders`, `order_items`, `order_status_history`, `loyalty_ledger`).
  - Payments, Offers & Ops (`brand_payment_settings`, `payment_transactions`, `refunds`, `payment_webhook_events`, `offers`, `offer_brand_targets`, `offer_outlet_targets`, `offer_product_targets`, `offer_redemptions`, `staff`, `notifications`, `audit_logs`, `printer_jobs`).
- **Isolation Guarantees:**
  - Every catalog, inventory, availability, order, payment, and staff table is keyed by `brand_id` (and `outlet_id` where operational).
  - Sold Out toggles write strictly to `outlet_product_availability` for the target `(outlet_id, product_id)` and append audit rows to `sold_out_records`.
  - Global Offers live independently of any selected outlet dashboard and enforce `brand_scope_mode`, `outlet_scope_mode`, exclusions, date/time windows, minimum order value, and caps server-side inside `utils/pricing.js`.

---

## 3. Application Footprint Summary

| Application | Directory | Routing / State | Auth Mode | Payment Mode |
| :--- | :--- | :--- | :--- | :--- |
| **TBH Website** | `biryani-heritage-takeaway-website/` | React Router + `MenuContext` / `CartContext` | Order Token / Customer Auth | Pickup Razorpay + Verify |
| **Bawaal Food Website** | `BawaalFood4/` | Custom Router + `StoreContext` / `CartContext` | Supabase Phone OTP | Razorpay Checkout + COD |
| **Crave It Website** | `CraveIt/` | HashRouter + Zustand (`user`, `cart`) | Supabase Phone OTP | Razorpay Checkout + COD |
| **Main React Native App** | `src/` | Expo Router + Zustand (`catalogStore`, `cartStore`, `orderStore`) | Supabase Phone OTP | Web Razorpay / Mobile Bridge + Verify + COD |
| **Admin Dashboard PWA** | `admin-dashboard/` | React Router + TanStack Query + Zustand | Supabase Operator Auth + RBAC | Payment Overview (No Secrets) |
| **Central Express API** | `biryani-heritage-takeaway-website/backend/` | Express 4 + Socket.IO + Zod | Bearer JWT + Printer API Key | Brand-Scoped Razorpay Client + Webhooks |
