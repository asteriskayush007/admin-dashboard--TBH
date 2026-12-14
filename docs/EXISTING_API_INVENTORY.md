# Existing API, Socket.IO & IPC Inventory Across All Projects

---

## 1. TBH Express Backend (`biryani-heritage-takeaway-website/backend/`)

Base URL: `VITE_BACKEND_URL` (Frontend `Checkout.jsx` default `http://localhost:5000`, `MyOrders.jsx` mismatch default `http://localhost:5001`).

### REST Endpoints (`/api/orders` & `/api/health`)

| Method & Path | Middleware / Auth | Request Body / Query | Response Structure | DB / Side Effects |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/health` | None | None | `{ status: "ok", timestamp, service: "Biryani Heritage Backend" }` | Health check only |
| `POST /api/orders/create` | `validateCreateOrder` (no user auth) | `{ items: [{ itemName, quantity, plateSize? }] }` | `201`: `{ success: true, order: { id, amount, currency } }` / `400` or `500` `{ success: false, error }` | Computes `total` via `utils/pricing.js`; creates Razorpay order in paise |
| `POST /api/orders/verify` | `validateVerifyPayment` (Razorpay HMAC check) | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature, customerName, phone, email?, takeawayTime, note?, items: [{ itemName, quantity, price, plateSize? }], subtotal, gst, total }` | `200`: `{ success: true, orderId, orderToken, message }` / `400` signature fail | Saves MongoDB `Order` (`Counter` -> `TBH-XXXX`); emits Socket.IO `new-order`; calls async `sendReceiptEmails()` |
| `GET /api/orders/unprinted` | `verifyPrinterApiKey` (`x-printer-api-key`) | None | `200`: `{ success: true, count, orders: Order[] }` / `401` `{ success: false, error }` | Queries MongoDB `{ paid: true, printed: false }` sorted oldest first |
| `POST /api/orders/mark-printed` | `verifyPrinterApiKey` (`x-printer-api-key`) | `{ orderId }` | `200`: `{ success: true, message }` / `400` or `404` | Updates MongoDB `Order` `{ printed: true }` |
| `POST /api/orders/my-orders` | None (`orderId` + `orderToken` possession check) | `{ orderTokens: [{ id, token }] }` | `200`: `{ success: true, orders: Order[] }` (`orderToken` deleted; **`signature` / `paymentId` still returned!**) | Queries MongoDB `$or` pairs sorted `createdAt: -1` |

### Socket.IO Events (`server.js` <-> `printer-app/main.js`)
- Auth: **None on Socket.IO handshake** (accepts any origin in CORS allowlist `FRONTEND_URL` / `http://localhost:3000`).
- Server -> Clients (`io.emit('new-order', payload)`): Emits `{ orderId, customerName, phone, takeawayTime, note, items, subtotal, gst, total, createdAt }`.

### Electron IPC Channels (`printer-app/main.js` <-> `printer-app/renderer/app.js`)
- Main -> Renderer: `'printer-status'` (`boolean`), `'server-status'` (`boolean`), `'new-order'` (`order`), `'print-success'` (`orderId`), `'print-error'` (`{ orderId, error, attempt }`), `'print-retry'` (`{ orderId, attempt }`).
- Renderer -> Main: `'check-status'`.

---

## 2. `BawaalFood4/` Website API Surface

- **Zero backend APIs.**
- Outbound Integration: Opens external WhatsApp deep link `https://wa.me/919919121513?text=<URL-encoded order summary or contact inquiry>` (`CartDrawer.tsx`, `ContactPage.tsx`).

---

## 3. `CraveIt/` (`bawaal-foods`) Mock Service Layer (`src/lib/api.ts`)

All functions run locally with `setTimeout` (`250ms`–`1400ms` simulated delay):
- `getCategories(): Promise<Category[]>`
- `getOffers(): Promise<Coupon[]>`
- `listRestaurants(q?: RestaurantQuery): Promise<Restaurant[]>`
- `getRestaurant(id: string): Promise<{ restaurant: Restaurant; menu: MenuSection[] }>`
- `search(query: string): Promise<SearchResult>`
- `sendOtp(phone: string): Promise<void>` (regex `^[6-9]\d{9}$`)
- `verifyOtp(otp: string): Promise<void>` (accepts strictly `"1234"`)
- `placeOrder(draft): Promise<Order>` (generates local `BWL-*` order)

---

## 4. Main React Native App (`src/lib/supabaseClient.ts` & `src/services/backendApi.ts`)

Env-activated (`EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY`):
- **Auth (`customerAuthApi`)**:
  - `POST /auth/v1/otp` `{ phone }`
  - `POST /auth/v1/verify` `{ phone, token, type: 'sms' }` -> followed by `GET /rest/v1/customers?auth_user_id=eq.<id>&select=id`
  - `POST /auth/v1/logout`
- **Storefront (`storefrontApi`)**:
  - `GET /rest/v1/brands?slug=eq.<brand>&select=id`
  - `GET /rest/v1/products?brand_id=eq.<uuid>&is_archived=eq.false&select=id,sku,name,is_archived`
  - `GET /rest/v1/outlet_product_availability?outlet_id=...|brand_id=...&select=product_id,is_available`
  - `POST /functions/v1/cart-quote` `{ brandId, outletId, offerId?, items: [{ productId, variantId, quantity }] }`
  - `POST /functions/v1/create-order` `{ brandId, outletId, customerId, addressSnapshot, paymentMethod, items, idempotencyKey, offerId?, deliveryInstruction? }`
  - `POST /functions/v1/verify-payment` `{ orderId, brandSlug, provider, providerOrderId, providerPaymentId, signature, amountPaise, outcome? }`
  - `GET /rest/v1/orders?id=eq.<orderId>&select=...`
  - `GET /rest/v1/customer_addresses?customer_id=eq.<customerId>&order=is_default.desc`

---

## 5. Admin Dashboard (`admin-dashboard/src/services/` & `admin-dashboard/supabase/functions/`)

Env-activated (`VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`):
- **Admin Auth (`supabaseAuthAdapter.ts`)**: `/auth/v1/token?grant_type=password`, `/auth/v1/recover`, `/auth/v1/user`, `/auth/v1/logout`, plus RLS reads on `user_profiles`, `user_assignments`, `roles`, `brands`, `outlets`.
- **Admin Repositories (`adminRepositories.ts`)**: Reads/writes via `/rest/v1/*` (`brands`, `outlets`, `categories`, `products`, `outlet_inventory_items`, `reorder_requests`, `payment_configurations`, `payment_transactions`, `refunds`, `customers`, `staff_members`, `audit_logs`, `orders`, `global_offers`), RPC `/rest/v1/rpc/set_outlet_product_availability`, and Edge Function `POST /functions/v1/admin-order-transition`.
- **Supabase Edge Functions (`admin-dashboard/supabase/functions/`)**:
  - `cart-quote`, `create-order`, `verify-payment`, `payment-webhook`, `admin-order-transition`.
