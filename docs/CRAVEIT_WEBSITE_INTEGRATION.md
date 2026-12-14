# Crave It Website Integration (`CraveIt/`)

**Brand Identity:** Crave It (`brandSlug = 'crave-it'`)  
**Verified Identity Audit Note:** Extracted from `Crave-It.zip`; internal source copy still displays legacy `"Bawaal Foods"` theme/palette (`#FFF8EC`, `#FFBE0B`, `#FF4F81`, `Bricolage Grotesque`) matching the RN app's Crave It tab. Kept strictly separate from `BawaalFood4/` (`brandSlug = 'bawaal'`) and pinned to `'crave-it'` on all backend requests.  
**Backend Target:** Central Multi-Brand Express API (`/api/v1/*`) + Supabase PostgreSQL + Supabase Phone OTP Auth

---

## 1. Architecture Summary

- **Mock Removal & Real Backend Integration (`src/lib/api.ts`):**
  - Replaced synthetic `wait()` timers, demo OTP (`"1234"`), hardcoded coupons (`COUPONS`), client-only `placeOrder`, and `seedOrders` / `seedAddresses` auto-population.
  - Pinned `CRAVEIT_BRAND_SLUG = 'crave-it'`.
  - Hydrates `/api/v1/brands/crave-it/config` & `/api/v1/brands/crave-it/menu?outletId=...` (mapping variants, addons, images, and `soldOut` states cleanly into `MenuSection[]` / `MenuDish[]` while preserving existing discovery cards, search, filters, and animations).
  - Loads active Crave It offers via `GET /api/v1/offers/applicable?brandSlug=crave-it`.
  - Uses `POST /api/v1/auth/customer/otp` and `POST /api/v1/auth/customer/verify` with 6-digit OTP boxes and paste support in `src/features/auth/AuthSheet.tsx`.
  - Persists customer profile (`GET/PATCH /api/v1/customers/me`) and addresses (`GET/POST/DELETE /api/v1/customers/me/addresses`) in `src/store/user.ts` (storage key migrated to `craveit-user` / `craveit-cart`).
  - Uses live server quotes (`POST /api/v1/cart/quote`) in `src/features/cart/useBill.ts` and `src/features/cart/CouponBox.tsx`.
  - Replaced fake UPI/Card/"Bawaal Wallet" forms in `src/pages/CheckoutPage.tsx` with verified **Razorpay Checkout** (`POST /api/v1/orders` + `POST /api/v1/payments/razorpay/verify`) and **Cash on Delivery**, using per-checkout idempotency keys and failure retry handling.
  - `src/pages/OrdersPage.tsx`, `src/pages/TrackingPage.tsx`, and `src/lib/tracking.ts` pull real order history (`GET /api/v1/orders`) and poll live backend order status (`GET /api/v1/orders/:orderNumber`) instead of a hardcoded 58-second demo timer.
  - Note on UI branding copy: Existing Hinglish UI copy and `index.html` meta labels (`"Bawaal Foods"`) were intentionally left intact per the Phase 5 rule preserving each website's existing branding/copy unless approved for rebranding.

---

## 2. Modified & Added Files

| Path | Role |
| :--- | :--- |
| `CraveIt/.env.example` | Added `VITE_BRAND_SLUG=crave-it`, `VITE_BACKEND_URL`, and public key placeholders |
| `CraveIt/src/types.ts` | Added `Photo.url`, `MenuDish.soldOut` / `backendProductId` / `variantId`, `CartLine` backend IDs, and `Order` backend fields |
| `CraveIt/src/components/ui/SmartImage.tsx` | Renders direct `photo.url` when provided by backend catalog |
| `CraveIt/src/components/ui/Stepper.tsx` | Added `disabled` prop with `Sold out` state on `AddButton` |
| `CraveIt/src/lib/api.ts` | Replaced mock delays/OTP/orders with live central Express API client (`crave-it`) |
| `CraveIt/src/lib/pricing.ts` | Propagates backend product/variant/addon IDs in `lineFromDish` and delegates authoritative totals to server quote |
| `CraveIt/src/lib/tracking.ts` | Maps real backend order statuses (`confirmed`, `preparing`, `ready`, `out_for_delivery`, `delivered`, `cancelled`) |
| `CraveIt/src/store/user.ts` | Removed `seedAddresses`/`seedOrders`; added `accessToken`, `hydrateAccount`, `rename`, `addAddress`, `removeAddress`, `refreshOrders` |
| `CraveIt/src/store/cart.ts` | Updated persist key to `craveit-cart` |
| `CraveIt/src/features/auth/AuthSheet.tsx` | Updated to 6-digit real Phone OTP verify flow + paste support; removed `"1234"` hint |
| `CraveIt/src/features/cart/actions.ts` | Resolves live restaurant info via `resolveRestaurantSync` |
| `CraveIt/src/features/cart/useBill.ts` | Calls `/api/v1/cart/quote` reactively and exposes `quoting` / `quoteError` |
| `CraveIt/src/features/cart/CouponBox.tsx` | Fetches live offers and validates promo codes via backend quote |
| `CraveIt/src/features/menu/DishCard.tsx` | Displays `Sold out` sticker and disables adding when `dish.soldOut` is true |
| `CraveIt/src/features/menu/CustomizeSheet.tsx` | Disables customization confirmation if dish is `soldOut` |
| `CraveIt/src/features/restaurants/RestaurantCard.tsx` | Resolves live coupon metadata via `getCachedCouponByCode` |
| `CraveIt/src/pages/CheckoutPage.tsx` | Replaced fake UPI/Card/Wallet forms with Razorpay verification + COD + idempotent backend order creation + error retry |
| `CraveIt/src/pages/OrdersPage.tsx` | Hydrates authenticated orders from `/api/v1/orders` with live status badges & Reorder |
| `CraveIt/src/pages/TrackingPage.tsx` | Polls `/api/v1/orders/:orderNumber` every 10s for real backend fulfillment status |
| `CraveIt/src/pages/ProfilePage.tsx` | Async profile rename (`PATCH /api/v1/customers/me`) and address CRUD |
| `CraveIt/src/pages/RestaurantPage.tsx` | Uses live coupon lookup `getCachedCouponByCode` |
| `CraveIt/src/pages/SearchPage.tsx` | Uses `resolveRestaurantSync` for dish restaurant links |
| `CraveIt/src/pages/FavoritesPage.tsx` | Resolves favorited restaurants via `resolveRestaurantSync` |
