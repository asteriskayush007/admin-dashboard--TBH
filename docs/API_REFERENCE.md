# Centralized API Reference (Phase 3 Express + Supabase)

**Base URL (Central Express API):** `http://localhost:5000` (production host configurable)  
**Envelope Format:**
- Success: `{ "success": true, "data": <payload> }`
- Error: `{ "success": false, "error": { "code": "<ERROR_CODE>", "message": "<human message>", "details": ... } }`
- Legacy TBH routes (`/api/orders/*`) retain their historical JSON response fields so the existing TBH web frontend and Electron printer work unchanged.

> [!NOTE]
> Previous Part 11 Supabase Edge Function stubs (`checkout-quote`, `checkout-create-order`, `verify-razorpay-payment`, `razorpay-webhook`, `admin-order-transition`, `admin-toggle-sold-out`) are now consolidated and superseded by the central Express API endpoints documented below (`/api/v1/*` and `/api/orders/*`). Direct RLS-protected browser queries remain active in the Admin Dashboard where read-only PostgreSQL access suffices.

---

## 1. Health & Observability

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Legacy health probe (`status`, `timestamp`, `service`, `database`, `supabaseConfigured`) |
| `GET` | `/api/v1/health` | Public | Versioned health check with identical readiness payload |

---

## 2. Authentication & Profile (`/api/v1/auth`)

| Method | Path | Auth | Request / Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/customer/otp` | Public | Body: `{ "phone": "+91..." }` -> forwards OTP request to Supabase Auth (`{ sent: true, phone }`) |
| `POST` | `/api/v1/auth/customer/verify` | Public | Body: `{ "phone", "token" }` -> verifies SMS OTP via Supabase Auth, creates/fetches `customers` row, returns `{ accessToken, expiresIn, user, customer, loyalty }` |
| `GET` | `/api/v1/auth/me` | Bearer JWT | Authoritative identity & permission inspection: `{ userId, email, phone, profile, roles, permissions, assignments, customer, loyalty }` |

---

## 3. Brands, Outlets & Catalog (`/api/v1/brands`, `/api/v1/outlets`, `/api/v1`)

| Method | Path | Auth | Query / Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/brands` | Public | Active brands list (`tbh`, `bawaal`, `crave_it`) |
| `GET` | `/api/v1/brands/:brandSlug/config` | Public | Returns `{ brand, outlets, payment: { provider, publicKeyId, codEnabled, upiEnabled, cardEnabled } }`. Never exposes secrets. |
| `GET` | `/api/v1/brands/:brandSlug/menu` | Public | Query: `outletId`, `vegOnly=true`. Hydrated `{ brand, outlet, categories, products, addonGroups, addons }` with outlet-isolated `is_available`, `manual_status`, and `price_override_paise`. |
| `GET` | `/api/v1/outlets` | Public | Query: optional `brandSlug` or `brandId` |
| `GET` | `/api/v1/outlets/serviceable` | Public | Query: required `brandSlug` or `brandId`, optional `pincode`. Returns matching outlets + operating hours + matched delivery area. |
| `GET` | `/api/v1/categories` | Public | Query: required `brandSlug` or `brandId` |
| `GET` | `/api/v1/products` | Public | Query: required `brandSlug` or `brandId`, optional `outletId` (validates `outlet.brand_id === brand.id`) |

---

## 4. Cart Quote, Orders & Tracking (`/api/v1`)

### `POST /api/v1/cart/quote` (Public / Optional Customer JWT)
Computes authoritative prices, GST, delivery charges, Global Offer eligibility, and 8+1 loyalty free-order eligibility purely on the server.
- **Request:**
  ```json
  {
    "brandSlug": "tbh",
    "outletId": "30000000-0000-0000-0000-000000000001",
    "fulfillmentType": "takeaway",
    "couponCode": "TBH20",
    "applyLoyaltyReward": false,
    "items": [
      { "productId": "50000000-0000-0000-0000-000000000001", "quantity": 1, "plateSize": "full", "addonIds": [] }
    ]
  }
  ```
- **Errors:** `400 BRAND_OUTLET_MISMATCH` / `400 ITEM_SOLD_OUT` / `400 INVALID_COUPON` / `400 OFFER_INELIGIBLE`

### `POST /api/v1/orders` (Requires Customer Bearer JWT)
Creates an idempotent PostgreSQL order + line items + payment transaction. When `paymentMethod === "razorpay"`, initializes a Razorpay order using brand-scoped keys (`razorpayFactory(brand.slug)`). When `paymentMethod === "cod"`, confirms immediately, writes a print job, and dispatches Socket.IO `'new-order'` + email receipt.
- **Extra Required Fields:** `idempotencyKey` (min 6 chars), `paymentMethod` (`"razorpay" | "cod"`), `customerName`, `customerPhone`
- **Response (`201 Created`, or `200 OK` on duplicate `idempotencyKey`):** `{ duplicate, order, orderToken, razorpay }`

### `GET /api/v1/orders` (Requires Customer Bearer JWT)
Returns customer order history with `order_token` stripped.

### `GET /api/v1/orders/:orderNumber` (Customer JWT OR `?token=<orderToken>` / `x-order-token`)
Returns sanitized order details strictly to the owning customer or a holder of the matching `order_token`. Returns `403 FORBIDDEN_ORDER_ACCESS` otherwise.

---

## 5. Payments (`/api/v1/payments`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/payments/razorpay/verify` | Customer JWT or `orderToken` | Validates `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature` in constant time (`timingSafeEqual`). Rejects mismatched orders (`400`) or invalid signatures (`400 INVALID_PAYMENT_SIGNATURE`), deduplicates repeat callbacks (`alreadyVerified: true`), marks order `paid`/`confirmed`, credits `loyalty_ledger`, and dispatches printer + email once. |
| `POST` | `/api/v1/payments/razorpay/webhook/:brandSlug?` | `x-razorpay-signature` + raw wire body (`req.rawBody`) | Constant-time HMAC verification over exact wire bytes. Deduplicates on `(provider, event_id)`. Handles `payment.captured` and `payment.failed` safely. |

---

## 6. Customer Profile, Offers & Notifications (`/api/v1/customers`, `/api/v1/offers`, `/api/v1/notifications`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/customers/me` | Customer JWT | Customer profile + 8+1 loyalty summary |
| `PATCH` | `/api/v1/customers/me` | Customer JWT | Updates `fullName` / `email` |
| `GET` | `/api/v1/customers/me/addresses` | Customer JWT | Saved addresses |
| `POST` | `/api/v1/customers/me/addresses` | Customer JWT | Adds saved delivery address |
| `GET` | `/api/v1/offers/applicable` | Public | Active non-expired promos filtered by `brandSlug` and `outletId` (honors exclusions) |
| `GET` | `/api/v1/offers` | Bearer JWT + `offers:manage` | Independent Global Offers listing across all brands (no outlet lock) |
| `GET` | `/api/v1/notifications` | Bearer JWT | Lists up to 50 notifications for current user |
| `PATCH` | `/api/v1/notifications/:id/read` | Bearer JWT | Marks notification read |

---

## 7. Admin & Outlet Inventory (`/api/v1/admin`, `/api/v1/inventory`)

| Method | Path | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/inventory/outlets/:outletId/availability` | Public | Outlet-specific availability statuses |
| `POST` | `/api/v1/inventory/outlets/:outletId/sold-out` | `availability:manage` (outlet-scoped) | Toggles `isAvailable` / `manualStatus` (`in_stock`, `low_stock`, `sold_out`) for that single outlet + writes `audit_logs` entry. Rejects cross-brand products (`403`) or unauthorized outlets (`403`). |
| `GET` | `/api/v1/admin/orders` | `orders:manage` (brand + outlet scoped) | Requires `brandSlug`/`brandId`. Filters strictly to outlets assigned to caller (`403` on unauthorized outletId). |
| `POST` | `/api/v1/admin/orders/:orderId/transition` | `orders:manage` (outlet-scoped) | Enforces `ALLOWED_ORDER_TRANSITIONS` (`pending -> confirmed -> preparing -> ready -> out_for_delivery -> delivered` or `cancelled`). Writes audit & status history. |
| `POST` | `/api/v1/admin/orders/:orderId/reprint` | `printer:dispatch` or `orders:manage` (outlet-scoped) | Re-queues & emits thermal print payload to `outlet:<outlet_id>` room. |
| `GET` | `/api/v1/admin/audit-logs` | `auth:manage` | Rejects querying another brand when caller lacks access (`403 FORBIDDEN_BRAND`). |

---

## 8. Thermal Printer API (`/api/v1/printer` & Socket.IO)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/printer/unprinted` | `x-printer-api-key` | Returns queued/retryable print jobs scoped to `x-printer-outlet-ids` (or all if omitted by authorized legacy single printer) |
| `POST` | `/api/v1/printer/mark-printed` | `x-printer-api-key` | Marks `printed` or `failed` (`error` string) in `printer_jobs` (rejects `403 FORBIDDEN_OUTLET` if printer lacks access to `order.outlet_id`) |

---

## 9. Legacy TBH Compatibility Routes (`/api/orders/*`)

Preserved strictly for backward compatibility with the existing TBH web frontend and Electron printer app while writing exclusively to Supabase PostgreSQL:

| Method | Path | Auth | Behavior vs Legacy MongoDB Version |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders/create` | Public (`validateCreateOrder`) | Resolves TBH default outlet, recomputes authoritative prices from PostgreSQL catalog, returns `{ success: true, order: { id, amount, currency } }` |
| `POST` | `/api/orders/verify` | Public (`validateVerifyPayment`) | Timing-safe HMAC check; deduplicates by `razorpay_payment_id`; persists authoritative prices into `orders`/`order_items`/`payment_transactions`/`printer_jobs`; emits Socket.IO `'new-order'` + email; returns `{ success: true, orderId, orderToken }` |
| `GET` | `/api/orders/unprinted` | `x-printer-api-key` (required now) | Reads `printer_jobs` from PostgreSQL scoped to `req.printerOutletIds` |
| `POST` | `/api/orders/mark-printed` | `x-printer-api-key` (required now) | Updates `printer_jobs` + order status in PostgreSQL |
| `POST` | `/api/orders/my-orders` | Public (with `orderToken` match when supplied) | Returns sanitized order lookup from PostgreSQL (redacts `signature` & `order_token`) |
