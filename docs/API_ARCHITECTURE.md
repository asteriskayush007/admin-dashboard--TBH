# Phase 1 — Centralized Express API Architecture (`TBH Express + Supabase`)

**Service Base URL:** `https://api.<domain>.com` (local default `http://localhost:5000`)  
**Consumers:** TBH Website, The Bawaal Food Website, Crave It Website, React Native Customer App, Admin Dashboard PWA, Electron Kitchen Printer App.

---

## 1. Security & Transport Layers

| Layer | Responsibility |
| :--- | :--- |
| **TLS + Helmet + CORS** | Strict origin allowlist (`TBH_WEB_URL`, `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `ADMIN_PWA_URL`, `PRINTER_LOCALHOST`, mobile native bearer requests without Origin), security headers via `helmet()`. |
| **Rate Limiting** | `express-rate-limit` tiered by route group: Auth/OTP triggers, Public Catalog reads, Checkout/Payment (`/create`, `/verify`), Admin mutations, Printer polling. |
| **Authentication Middleware** | `requireCustomerAuth` & `requireAdminAuth`: Verifies Supabase JWT via server-side Supabase Auth (`supabase.auth.getUser(token)` or JWKS ES256/HS256 verification). Never trusts client role headers. |
| **Authorization Middleware** | `requirePermission(code, scope)`: Resolves RBAC permissions + `(brand_id, outlet_id)` grants from PostgreSQL `user_brand_access` / `user_outlet_access`. |
| **Printer Machine Auth** | `verifyPrinterApiKey`: Compares hashed `x-printer-api-key` against per-station / global key on **both** REST polling routes and **Socket.IO `io.use()` handshake**. |
| **Input Validation** | `zod` request schemas on every Express route (replacing basic manual array checks in `validateOrder.js`). |

---

## 2. REST API Endpoint Surface (Evolved Central Express Server)

### A. Public & Storefront Discovery (Brand/Outlet Scoped)

| Method & Endpoint | Auth | Purpose | Response Highlights |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/health` | Public | Liveness + PostgreSQL connectivity check | `{ status, db: "ok", timestamp }` |
| `GET /api/v1/brands/:brandSlug/config` | Public | Brand theme/metadata, open outlets, operating hours, Razorpay public `key_id`, supported fulfillment types (`takeaway`, `delivery`) | Zero secrets; explicit public payment key only |
| `GET /api/v1/outlets/serviceable` | Public | Query `?brandSlug=&lat=&lng=&pincode=` -> matches active `outlet_service_areas` & `outlet_operating_hours` | Nearest active `outlet_id`, ETA mins, `min_order_paise`, `delivery_fee_paise` |
| `GET /api/v1/brands/:brandSlug/menu` | Public | Query `?outletId=&vegOnly=` -> returns categories, products, `product_variants` (paise), addon groups/addons, Storage image URLs, and **`is_available` from `outlet_product_availability` for that `outletId`** | Completely replaces hardcoded `data.js`, `menu.ts`, `dishes.ts`, `menuData.ts`, `brandMenus.ts` |
| `GET /api/v1/offers/applicable` | Optional JWT | Query `?brandSlug=&outletId=` -> returns customer-visible active `offers` scoped to that brand/outlet (excluding drafts/paused/expired) | Public promo banners & coupon codes |

### B. Customer Profile, Addresses, Favorites & Loyalty

| Method & Endpoint | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/customer/me` | Customer JWT | Returns `customers` row + current `8 + 1` cycle progress (`completed_in_cycle`, `is_ninth_order_free`) computed server-side |
| `PATCH /api/v1/customer/me` | Customer JWT | Updates name/email (`phone` changes flow through Supabase Auth) |
| `GET / POST / PATCH / DELETE /api/v1/customer/addresses` | Customer JWT | CRUD on `customer_addresses` (RLS-backed or scoped by `auth.uid()`) |
| `GET / POST / DELETE /api/v1/customer/favorites/:productId` | Customer JWT | Syncs `customer_favorites` across Web & Mobile |

### C. Authoritative Cart Quote, Order Placement & Payments

| Method & Endpoint | Auth | Purpose & Guarantees |
| :--- | :--- | :--- |
| `POST /api/v1/checkout/quote` | Optional Customer JWT (Guest allowed if takeaway enabled, or Customer JWT required) | Input: `{ brandSlug, outletId, fulfillmentType, items: [{ productId, variantId, quantity, addonIds[] }], couponCode?, applyLoyaltyReward? }`. Server validates outlet open hours, sold-out flags, computes variant+addon prices in paise, tax, delivery fee, Global Offer eligibility/cap, and `8+1` reward eligibility. |
| `POST /api/v1/orders` | Customer JWT (or guest takeaway session token for Web takeaway compatibility) | Input includes `idempotencyKey`. Calls PostgreSQL transactional order-creation function (`create_verified_order`): locks/validates availability, creates `orders` (`pending` status, `TBH-XXXX`/`BWL-XXXX`/`CRV-XXXX` number, `order_token`), freezes `order_items` & `order_item_addons`, reserves offer redemption / loyalty slot if eligible. If `paymentMethod === 'cod'` or free `9th` order (`total_paise === 0`), immediately triggers print job + confirmation email. If online payment, creates **Razorpay Order** using per-brand server `key_secret` and returns `{ orderId, orderNumber, orderToken, razorpay: { orderId, amountPaise, currency, keyId } }`. |
| `POST /api/v1/payments/razorpay/verify` | Customer JWT / Signed Order Token | Verifies Razorpay HMAC-SHA256 signature (`razorpay_order_id|razorpay_payment_id`) against the brand's `payment_secret`, verifies captured amount matches `orders.total_paise`, calls transactional `finalize_verified_payment` RPC (idempotent on `provider_payment_id`), creates `printer_jobs` row, emits Socket.IO `'new-order'` to `outlet:{outletId}`, dispatches email receipt. |
| `POST /api/v1/payments/razorpay/webhook` | Razorpay Signature Header (`x-razorpay-signature`) | **Critical Resilience Endpoint**: Handles `payment.captured`, `payment.failed`, `refund.processed`. Logs raw event into `payment_webhook_events` (`UNIQUE(webhook_event_id)`). Finalizes paid orders & queues kitchen print even if user closed browser/app mid-checkout! |

### D. Customer Order History, Reorder & Tracking

| Method & Endpoint | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/customer/orders` | Customer JWT | Returns customer's orders across all 3 brands (never leaks `signature` / gateway secrets) |
| `GET /api/v1/customer/orders/:orderNumber` | Customer JWT **or** `(orderNumber + orderToken)` | Replaces legacy `/api/orders/my-orders`. Explicitly projects safe receipt fields (excludes `razorpay_signature` and internal admin notes). |
| `POST /api/v1/customer/orders/:orderId/reorder-check` | Customer JWT | Validates historical items against target `outlet_product_availability` and returns current prices + any sold-out warnings. |

### E. Kitchen Thermal Printer Service (Backwards-Compatible Evolution)

| Channel / Endpoint | Auth | Purpose |
| :--- | :--- | :--- |
| `Socket.IO Namespace /` (`outlet:{outletId}` rooms) | `x-printer-api-key` in `socket.handshake.auth.apiKey` or header | Server pushes `'new-order'` **strictly to sockets bound to the order's `outlet_id`** (never global `io.emit`). Payload includes `brandName`, `brandSlug`, `orderNumber`, `fulfillmentType`, `address`/`pickupTime`, `items`, `addons`, `paymentStatus`, `taxPaise`, `totalPaise`. |
| `GET /api/v1/printer/unprinted` *(alias `/api/orders/unprinted` during migration)* | `verifyPrinterApiKey` (`x-printer-api-key`) | Polls `printer_jobs` joined with `orders` where `status IN ('queued', 'dispatched')` for the station's assigned `outlet_ids`. |
| `POST /api/v1/printer/mark-printed` *(alias `/api/orders/mark-printed`)* | `verifyPrinterApiKey` (`x-printer-api-key`) | Marks `printer_jobs.status = 'printed'`, increments attempts / stores failure diagnostics if `'failed'`. |

### F. Admin Dashboard APIs (`/api/v1/admin/*`)

| Endpoint Group | Required Permission | Purpose |
| :--- | :--- | :--- |
| `GET / PATCH /api/v1/admin/brands/:brandId/outlets/*` | `outlets:manage` | Outlet hours, delivery zones, pause/open toggle |
| `GET / POST / PATCH / DELETE /api/v1/admin/brands/:brandId/menu/*` | `menu:manage` | Categories, products, variants, addons, Storage image upload signed URLs |
| `POST /api/v1/admin/outlets/:outletId/sold-out` | `availability:manage` | Toggle product availability + write `sold_out_records` + broadcast update |
| `GET / PATCH /api/v1/admin/outlets/:outletId/inventory/*` | `inventory:manage` | Stock quantities, low-stock thresholds, supplier reorder requests |
| `POST /api/v1/admin/orders/:orderId/transition` | `orders:manage` | Server-enforced order state machine (`pending -> confirmed -> preparing -> ready -> out_for_delivery -> delivered` or `cancelled`), audit log, customer notification |
| `POST /api/v1/admin/orders/:orderId/reprint` | `orders:manage` | Creates a new `printer_jobs` retry record & emits Socket.IO `'new-order'` |
| `POST /api/v1/admin/payments/:transactionId/refund` | `payments:refund` | Executes Razorpay Refund API + writes `refunds` & `audit_logs` |
| `GET / POST / PATCH /api/v1/admin/offers/*` | `offers:manage` | Brand-independent CRUD for `global_offers`, targets (`brand`, `outlet`, `category`, `product`), pause/resume/archive |
| `GET /api/v1/admin/analytics/summary` | `analytics:view` | Cross-brand or scoped revenue, AOV, conversion, offer redemptions |
| `GET / POST / PATCH /api/v1/admin/staff/*` & `audit-logs` | `staff:manage` / `audit:view` | Staff roster, role grant assignments, immutable audit viewer |

---

## 3. Legacy TBH Endpoint Compatibility Bridge

During cutover (until TBH website frontend switches cleanly to `/api/v1/*`), Express mounts compatibility aliases:
- `POST /api/orders/create` -> maps legacy `{ items }` into Brand `'tbh'` / Default LDA Colony Outlet and delegates to v1 checkout quote + Razorpay order creation.
- `POST /api/orders/verify` -> verifies Razorpay signature against TBH secret, writes into Supabase `orders` + `order_items` + `payment_transactions` + `printer_jobs`, emits Socket.IO `'new-order'`, returns `{ success, orderId: order_number, orderToken }`.
- `POST /api/orders/my-orders` -> queries Supabase `orders` by `(order_number, order_token)`, **strips `razorpay_signature`**, returns receipt view.
- `GET /api/orders/unprinted` & `POST /api/orders/mark-printed` -> backs onto Supabase `printer_jobs` once `printer-app` includes `x-printer-api-key`.
