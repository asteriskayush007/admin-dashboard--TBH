# React Native Customer App Backend Integration (`src/`)

**Workspace Root:** `/Users/anshyadav/Desktop/TheBriyaniHeritageApp`  
**Framework:** Expo `~58.0.23`, React Native `0.88.1`, Expo Router `~58.0.30`  
**Central Backend Target:** Shared Express API (`biryani-heritage-takeaway-website/backend/`) + Supabase PostgreSQL & Realtime

---

## 1. Preserved Functionality

- Retained Expo Router navigation (`src/app/_layout.tsx` + `<BottomTabBar />`), the 3-brand header switcher (`TBH`, `Crave It`, `Bawaal Foods` in `BrandSwitcherBar.tsx`), dynamic Veg/Non-Veg + brand theming (`brandThemes.ts`, `dietStore.ts`), GPS location selector (`LocationModal.tsx`), and per-brand isolated carts (`cartStore.ts`).

---

## 2. Central API & Data Architecture

1. **HTTP & Environment Layer ([src/lib/supabaseClient.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/lib/supabaseClient.ts)):**
   - Reads only public `EXPO_PUBLIC_BACKEND_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and `EXPO_PUBLIC_RAZORPAY_KEY_ID`.
   - Automatically maps `localhost`/`127.0.0.1` to `10.0.2.2` when running inside Android emulators (`Platform.OS === 'android' && Constants.isDevice === false`).
   - Wraps `{ success: true, data }` envelopes via `centralBackendFetch`.

2. **Unified Storefront Service ([src/services/backendApi.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/services/backendApi.ts)):**
   - Brand config & active outlets (`GET /api/v1/brands/:brandSlug/config`, `GET /api/v1/outlets/serviceable`).
   - Menu hydration with variants, add-on group links, images, and outlet availability (`GET /api/v1/brands/:brandSlug/menu?outletId=...`).
   - Applicable Global Offers (`GET /api/v1/offers/applicable?brandSlug=...&outletId=...`).
   - Authoritative Cart Quote (`POST /api/v1/cart/quote`).
   - Order Placement (`POST /api/v1/orders`) with idempotency keys & backend `outletId`.
   - Razorpay Verification (`POST /api/v1/payments/razorpay/verify`) + hosted mobile checkout bridge (`GET /api/v1/payments/razorpay/checkout-page`) for `expo-web-browser` on Android/iOS without breaking Expo Go compatibility.
   - Order history & single-order tracking (`GET /api/v1/orders`, `GET /api/v1/orders/:orderNumber`).
   - Profile, saved addresses (`GET/PATCH /api/v1/customers/me`, `GET/POST/DELETE /api/v1/customers/me/addresses`), notifications (`/api/v1/notifications`), and `customer_favorites`.

3. **Reactive Stores & Live UI Screens:**
   - [src/store/catalogStore.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/store/catalogStore.ts): Merges live backend catalog updates onto brand menus, tracks outlet IDs per brand, resolves serviceable outlets on GPS pincode changes ([LocationModal.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/components/common/LocationModal.tsx)), and updates Home/Explore/Search/Dish Details ([index.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/index.tsx), [explore.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/explore.tsx), [search.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/search.tsx), [dish/[id].tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/dish/[id].tsx)).
   - [src/store/cartStore.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/store/cartStore.ts) & [src/app/cart.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/cart.tsx): Replaced hardcoded coupon math with server quotes (`refreshQuote`, `applyServerCoupon`), shows stale/sold-out & price-change alerts with 1-tap cleanup, and renders live applicable offer chips.
   - [src/app/checkout.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/checkout.tsx): Removed the 700ms simulated checkout bypass and fixed the old `outletId: selectedAddr.id` bug. Uses `activeOutlet.id`, enforces OTP authentication before checkout, runs Razorpay verification (Web SDK or `WebBrowser.openAuthSessionAsync` deep-link callback on Android/iOS) before confirming payment, and retains cart + `idempotencyKey` on payment retry.
   - [src/store/orderStore.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/store/orderStore.ts), [src/app/orders.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/orders.tsx), [src/app/tracking/[orderId].tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/tracking/[orderId].tsx): Hydrates authenticated order history, checks real-time catalog availability before reordering, and replaces simulated local stage advancement with live backend refresh.

4. **Realtime Updates ([src/services/realtimeService.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/services/realtimeService.ts) & [src/app/_layout.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/_layout.tsx)):**
   - Subscribes via authenticated Phoenix WebSockets (Supabase Realtime) with polling fallback to `outlet_product_availability`, `orders` (`customer_id` scoped), and `notifications` (`recipient_user_id` scoped).

---

## 3. Security & Brand Isolation Verification

- Service-role keys and Razorpay secrets (`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET_*`) remain strictly on the Express server.
- Mobile Razorpay checkout bridge HTML validates `redirectUri` schemes (`thebriyaniheritageapp://`, `exp://`, `http://localhost`) and sets a strict route CSP allowing only `checkout.razorpay.com` and `api.razorpay.com`.
- Orders and cart quotes validate `brandSlug` + `outletId` ownership (`BRAND_OUTLET_MISMATCH`) and catalog prices server-side.
