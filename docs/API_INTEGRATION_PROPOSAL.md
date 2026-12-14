# Centralized API Integration Proposal

**Prepared by:** Senior Software Architect, Backend Architect & Database Analyst  
**Date:** 2026-12-12  
**Status:** Architecture Proposal Only (No Edge Functions, endpoints, or client SDKs implemented)

---

## 1. Existing Verified Functionality

### 1.1 Existing Backend APIs in Workspace
- **Customer App (`src/`):** **Zero** backend HTTP/RPC endpoints exist. All data reads come from bundled TypeScript modules (`brandMenus.ts`, `menuData.ts`, `categories.ts`, `banners.ts`, `restaurantInfo.ts`), and all mutations write to local device storage via Zustand.
- **Admin Dashboard (`admin-dashboard/`):** **Zero** live backend calls exist. Client interfaces are cleanly abstracted behind adapter contracts ready to swap:
  - `AuthService` (`src/services/auth/authService.ts`) → currently `MockAuthAdapter`
  - `WorkspaceDirectoryService` (`src/types/workspace.ts`) → currently `MockWorkspaceAdapter`
  - TanStack Query (`QueryClientProvider` in `src/app/providers.tsx`) is already configured for server state caching and invalidation.
- **Website APIs:** **Pending Website Source ZIP Inspection.**

---

## 2. Missing Functionality

1. Customer authentication endpoints (OTP send/verify, session refresh, profile sync).
2. Brand & outlet serviceability endpoints (GPS/pincode → nearest active `outlet_id` per `brand_id`).
3. Dynamic catalog & outlet-scoped availability endpoints (serving `dishes`, `dish_variants`, `categories`, and `outlet_dish_availability`).
4. Server-authoritative Cart Quote, Offer Validation, and Order Placement endpoints.
5. Payment gateway order creation, signature verification, webhook ingestion, and refund initiation.
6. Admin CRUD & workflow endpoints (order status state machine transitions, outlet sold-out toggling, menu/inventory management, independent Global Offers CRUD + analytics).

---

## 3. Proposed Unified API Surface

All three consumer channels (**Customer App**, **Brand Websites**, **Admin Dashboard**) consume one versioned API (`/v1`), using Supabase Auth JWTs + Edge Functions / REST endpoints backed by Postgres RLS.

### 3.1 Customer-Facing & Storefront Endpoints (`/v1/storefront/*`)

| Endpoint | Method | Scope / Isolation | Purpose |
| :--- | :--- | :--- | :--- |
| `/v1/auth/otp/request` & `/verify` | `POST` | Global Customer | Phone OTP authentication & JWT issuance |
| `/v1/brands` | `GET` | Public | Fetch active brand metadata (`tbh`, `bawaal`, `crave-it`) & themes |
| `/v1/outlets/resolve` | `GET` | `(brand_slug, lat, lng / pincode)` | Resolve serviceable `outlet_id` for customer delivery address |
| `/v1/menu` | `GET` | `(brand_slug, outlet_id)` | Return categories, dishes, variants + outlet-specific `is_available` flag |
| `/v1/cart/quote` | `POST` | `(brand_id, outlet_id, customer_id?)` | Server-calculates item prices, delivery fee, GST, loyalty eligibility (8+1), & offer validation |
| `/v1/orders` | `POST` | `(brand_id, outlet_id, customer_id)` | Atomically verifies sold-out state, offer validity, loyalty credit, & creates order + payment intent |
| `/v1/orders` & `/v1/orders/:id` | `GET` | `customer_id = auth.uid()` | Fetch customer order history & live status timeline |
| `/v1/orders/:id/reorder-check` | `POST` | `(order_id, target_outlet_id)` | Returns current item prices & flags any sold-out dishes before populating cart |
| `/v1/customer/addresses` | `GET/POST/PATCH/DELETE` | `customer_id = auth.uid()` | Persisted customer delivery addresses |
| `/v1/loyalty/summary` | `GET` | `customer_id = auth.uid()` | Server-verified 8+1 order milestone counter |

### 3.2 Payment & Webhook Endpoints (`/v1/payments/*`)

| Endpoint | Method | Security Model | Purpose |
| :--- | :--- | :--- | :--- |
| `/v1/payments/create-session` | `POST` | Authenticated Customer | Looks up `brand_payment_configs` by `orders.brand_id` and creates gateway order using server `total_paise` |
| `/v1/payments/verify` | `POST` | Authenticated Customer + HMAC | Verifies checkout callback signature before marking UI pending confirmation |
| `/v1/payments/webhook/:provider` | `POST` | **Gateway Webhook Signature Only** | Authoritative source of truth for `paid` / `failed` / `refunded` + idempotency key |

### 3.3 Admin Control Plane Endpoints (`/v1/admin/*`)

| Endpoint | Method | Required Permission & Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `/v1/admin/me` | `GET` | Authenticated Admin | Returns verified `AdminUser`, `role`, `brandScopes`, `outletScopes`, `permissions[]` |
| `/v1/admin/brands` & `/outlets` | `GET` | Scoped by `admin_assignments` | Lists permitted brands and outlets |
| `/v1/admin/dashboard/kpis` | `GET` | `(brand_id, outlet_id?)` | Real aggregated KPIs (`total`, `pending`, `preparing`, `delivered`, `cancelled`, `revenue`, `aov`, `active_items`) |
| `/v1/admin/orders` | `GET` | `(brand_id, outlet_id?, filters, sort)` | Searchable/filterable paginated outlet order queue |
| `/v1/admin/orders/:id/transition` | `POST` | `orders:manage` + outlet scope | Validates `ALLOWED_ORDER_TRANSITIONS` server-side, updates status, appends `order_status_history`, triggers notification |
| `/v1/admin/sold-out` | `GET/PUT` | `menu:manage` + `(outlet_id, dish_id)` | Updates ONLY `outlet_dish_availability(outlet_id, dish_id)` with reason & actor audit |
| `/v1/admin/offers` | `GET/POST/PATCH` | `offers:manage` (NO `outlet_id` required!) | Independent Global Offers CRUD across 1–3 brands, outlet inclusions/exclusions, product targets, stacking |
| `/v1/admin/offers/:id/status` | `POST` | `offers:manage` | Pause, Resume (server rejects if `end_date` expired), or Archive |
| `/v1/admin/offers/:id/performance` | `GET` | `offers:manage` | Real redemption counts, discount cost, & attributed revenue |

### 3.4 Adapter Swap Path for Existing Frontends
- **Admin Dashboard:** Implement `SupabaseAuthAdapter implements AuthService`, `ApiWorkspaceAdapter implements WorkspaceDirectoryService`, and TanStack Query hooks calling `/v1/admin/*`—no UI rewrites required in `OrdersPage`, `SoldOutPage`, `OffersPage`, or `OfferWizardDialog`.
- **Customer App:** Replace `cartStore` hardcoded `applyCoupon`, `getTaxes`, `getDeliveryCharge`, and `checkout.tsx` `setTimeout` with calls to `/v1/cart/quote`, `/v1/orders`, and `/v1/payments/create-session`.

---

## 4. Risks and Dependencies

- **Server-Side Discount & Loyalty Engine Complexity:** `cart/quote` and `orders` must consistently evaluate brand targeting, outlet inclusions/exclusions, dish/category targets, time/day windows, stacking groups, min order value, max cap, AND 8+1 loyalty rules inside one deterministic pricing module.
- **Webhook vs. App Callback Race Condition:** Customer app may close immediately after UPI app redirect; `/v1/payments/webhook/:provider` must independently finalize payment status and confirm the order even if the client callback never fires.
- **Offline/Poor Connectivity on Mobile:** Checkout requests must carry a client `idempotency_key` (`UUID`) so retry taps do not create duplicate orders.

---

## 5. Questions Requiring Business Confirmation

1. Which payment gateway(s) will be integrated first (`Razorpay`, `Cashfree`, `PayU`, etc.)?
2. Should order notifications to outlet staff use Admin Dashboard real-time audio/toast alerts (`Supabase Realtime`), WhatsApp/SMS alerts, or a thermal printer integration?
3. When an admin transitions an order to `Cancelled` on an already-paid UPI/Card order, should the backend trigger an automatic gateway refund immediately or queue a refund approval in `Payments`?
4. Do any third-party aggregators (Zomato/Swiggy) need webhook ingestion later, or is this platform purely direct-to-consumer (D2C) for the 3 brands?
