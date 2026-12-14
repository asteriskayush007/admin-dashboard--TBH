# Customer Application Integration Audit (`src/`)

**Prepared by:** Senior Software Architect, Backend Architect & Database Analyst  
**Date:** 2026-12-12  
**Target Codebase:** `/Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/` (Read-Only Audit)

---

## 1. Existing Verified Functionality

### 1.1 Framework, Dependencies & Configuration
- **Framework:** Expo SDK `~58.0.23`, React `19.3.0`, React Native `0.88.1`, Expo Router `~58.0.30` (file-based navigation under `src/app/`).
- **Compiler & Tooling (`app.json`, `tsconfig.json`):** TypeScript `~6.0.3` (`strict: true`), `typedRoutes: true`, `reactCompiler: true`, Continuous Native Generation (`ios/` and `android/` present locally).
- **State & Persistence:** Zustand `^5.0.16` backed by `@react-native-async-storage/async-storage` `2.2.0` (with explicit `window.localStorage` web fallback in `cartStore.ts`, `dietStore.ts`, `loyaltyStore.ts`).
- **Location & Device Packages:** `expo-location` `~58.0.20`, `expo-image`, `expo-haptics`, `expo-linear-gradient`, `expo-linking`, `expo-web-browser`.
- **Environment Variables:** Zero `.env*` files exist in the project root; no `EXPO_PUBLIC_*` API base URLs or SDK keys are referenced in `src/`.

### 1.2 Screens & Navigation (`src/app/`)
| Route File | Responsibility (Verified) | Data Source |
| :--- | :--- | :--- |
| `_layout.tsx` | Root Expo Router Stack + `BottomTabBar` + animated splash | Local state |
| `index.tsx` | Brand-themed Home feed with `Header`, `BrandSwitcherBar`, banners, categories, bestsellers, Veg toggle | `brandMenus.ts`, `brandStore.ts`, `dietStore.ts` |
| `explore.tsx` | Full menu catalog with sort/filter (`popular`, `rating`, `price-asc`, `price-desc`) & category chips | `brandMenus.ts` |
| `search.tsx` | Client-side brand-scoped dish search & trending keywords | `brandMenus.ts` |
| `dish/[id].tsx` | Dish detail view with `PortionOption` (`half`/`full`/`single`) & quantity add-to-cart | `findDishById()` |
| `cart.tsx` | Per-brand active cart + past-orders reorder tab + client-side coupon & 8+1 free check | `cartStore.ts`, `orderStore.ts`, `loyaltyStore.ts` |
| `checkout.tsx` | Delivery address selection, payment method picker, client-side order creation (`setTimeout` 700ms) | `userStore.ts`, `cartStore.ts`, `orderStore.ts`, `loyaltyStore.ts` |
| `orders.tsx` | Order history list with 1-tap `handleReorder` (switches brand & populates brand cart) | `orderStore.ts`, `cartStore.ts` |
| `tracking/[orderId].tsx` | 5-stage visual timeline (`Order Placed` -> `Delivered`), mock driver card, manual "Advance Stage" demo button | `orderStore.ts` |
| `profile.tsx` | Static patron card, 8+1 `LoyaltyBanner`, recent order shortcut, external website links | `userStore.ts`, `loyaltyStore.ts`, `restaurantInfo.ts` |
| `addresses.tsx` | Manage saved addresses via `userStore` | `userStore.ts` |
| `about.tsx`, `contact.tsx` | Static brand heritage story, map link, tel/mailto links, local catering inquiry state | `restaurantInfo.ts` |

### 1.3 Verified Client Stores & Isolation
- **Brand Store (`src/store/brandStore.ts`):** Manages `activeBrand: 'tbh' | 'crave-it' | 'bawaal'` (defaults to `'tbh'`).
- **Cart Store (`src/store/cartStore.ts`):** Already isolates carts cleanly per brand (`carts: Record<BrandId, BrandCartData>`), supporting independent `items`, `appliedCoupon`, `couponDiscount`, and `deliveryInstruction` per brand.
- **Loyalty Store (`src/store/loyaltyStore.ts`):** Implements global `8 + 1` reward (`ORDERS_REQUIRED_FOR_FREE = 8`), counting `totalOrdersPlaced` and `freeOrdersClaimed` across all brands.
- **Order Store (`src/store/orderStore.ts`):** Stores `Order[]` with `brandId`, `orderNumber`, `paymentMethod`, `paymentStatus`, `currentStage`, and `timeline`. Seeded with 1 sample order (`ord-1029` for `tbh`).
- **User Store (`src/store/userStore.ts`):** Stores static default profile (`Aamir Nawab`, `+91 99191 21513`, `patron@biryaniheritage.com`) and 2 Lucknow sample addresses (`addr-1`, `addr-2`), plus `LocationModal` GPS updates (`addr-live`).

---

## 2. Missing Functionality (Gaps for Centralized Backend)

1. **Zero API / Network Integration:** No `fetch`, `axios`, REST client, GraphQL client, or Supabase/Firebase SDK calls exist anywhere in `src/`.
2. **No Customer Authentication:** No phone OTP, email/password, social auth, session token refresh, or guest-to-user merge flow exists.
3. **No Outlet Selection or Serviceability Check:** `restaurantInfo.ts` defines a single hardcoded kitchen and 6 static Lucknow `deliveryZones`. There is no `outletId` on dishes, carts, or orders, and no GPS-to-outlet serviceability resolution.
4. **No Real Payment Gateway:** `checkout.tsx` accepts `'UPI / Online'`, `'Credit/Debit Card'`, or `'Cash on Delivery'`, waits 700ms, and immediately marks online methods `paymentStatus: 'Paid'` without initiating or verifying any gateway transaction.
5. **No Server-Validated Offers or Loyalty:**
   - `cartStore.applyCoupon()` hardcodes 11 promo codes client-side; codes are not scoped to `brandId` or `outletId` (e.g., `BAWAAL50` currently applies inside a TBH cart).
   - `loyaltyStore` counts orders in client `AsyncStorage`/`localStorage` and sets `finalPayable = 0` purely on the device.
6. **No Sold-Out or Dynamic Availability State:** `Dish` in `src/types/menu.ts` has no `isAvailable`, `outletAvailability`, or `stockStatus` field; all static dishes appear permanently in stock.
7. **Order Status Mismatch vs. Admin Dashboard:** Customer app `OrderStage` has 5 stages (`Order Placed`, `Order Confirmed`, `Preparing Your Food`, `Out for Delivery`, `Delivered`) — missing **`Ready`** and **`Cancelled`** supported by the Admin Dashboard.
8. **Missing Push / Real-Time Notifications:** No `expo-notifications`, FCM/APNs token registration, or WebSocket/Realtime subscription exists for order status updates.
9. **Missing Environment Configuration:** No `EXPO_PUBLIC_API_URL`, Supabase URL/anon key, or gateway key wiring exists.

---

## 3. Proposed Improvements

1. **Introduce an API Service Layer (`src/services/api/`):** Keep existing Zustand UI components intact while migrating data loaders (`getBrandDishes`, `getBrandCategories`, `getBrandBanners`, `getBrandOffers`) from static TS imports to TanStack Query / async API repositories backed by the unified backend.
2. **Add Brand + Outlet Context Resolution:** Pass `{ brandId, outletId }` from resolved GPS/delivery address (with graceful fallback to nearest/default outlet per brand) on every menu, availability, cart quote, and checkout request.
3. **Server-Authoritative Cart Quote Endpoint:** Replace client-side `applyCoupon`, `getDeliveryCharge`, `getTaxes`, and `isNinthOrderFree` price overrides with a backend `POST /cart/quote` preview + server-computed checkout verification.
4. **Add Real-Time Order Tracking & Push Notifications:** Subscribe `tracking/[orderId].tsx` to backend order updates (Realtime or polling) and map all 7 canonical backend statuses (`pending`, `confirmed`, `preparing`, `ready`, `out_for_delivery`, `delivered`, `cancelled`) to friendly patron labels.
5. **Safe Reorder Validation:** In `orders.tsx` and `cart.tsx`, validate archived/sold-out dishes and updated outlet prices when re-adding past order items to cart.

---

## 4. Risks and Dependencies

- **Client-Side Price/Coupon Tampering:** Until `checkout.tsx` and `cartStore.ts` stop computing authoritative totals and free-order flags locally, real money transactions cannot be enabled safely.
- **Type Coupling (`src/types/menu.ts`):** `Dish.category` uses a strict string union of 17 category names, and `OrderStage` uses 5 English display sentences. Adding new categories or `'Ready'` / `'Cancelled'` statuses requires coordinated schema/type updates.
- **Cross-Brand BrandId Spelling Note:** Customer app uses `'bawaal'` (`src/types/menu.ts`) and display name `'Bawaal Foods'` / `'BAWAAAL FOOD'`, whereas Admin uses `id: 'bawaal'` and `'The Bawaal Food'`. Canonical DB `brand_slug` / `brand_code` (`tbh`, `bawaal`, `crave-it`) aligns both apps if standardized now.

---

## 5. Questions Requiring Business Confirmation

1. Should customers log in **before** browsing menus, or browse anonymously and authenticate via Phone OTP only at checkout?
2. Should the **8 + 1 Free Order** reward apply **cross-brand** (as currently written in `loyaltyStore.ts`: any 8 orders across TBH + Crave It + Bawaal unlock 1 free order on the 9th) or per-brand, and should the 9th free order have a **maximum ₹ discount cap**?
3. When a user switches brands (`TBH` ↔ `Crave It` ↔ `The Bawaal Food`), should they keep one unified customer profile & saved addresses across all 3 brands (already true in `userStore.ts`)?
4. Should delivery fees (currently free >= ₹499, else ₹35) and GST/tax (currently 5%) remain uniform across all 3 brands or become configurable per brand/outlet?
