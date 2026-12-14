# Main React Native Customer Application (`src/`) — Technical Audit

**Workspace Root:** `/Users/anshyadav/Desktop/TheBriyaniHeritageApp`  
**Package Name:** `thebriyaniheritageapp` v1.0.0  
**Bundle / Package ID:** `com.rimjhimmishra.TheBriyaniHeritageApp` (`app.json`)

---

## 1. Framework, Dependencies & Entry Points

- **Framework**: Expo `~58.0.23`, React Native `0.88.1`, React `19.3.0`, Expo Router `~58.0.30` (`typedRoutes: true`, `reactCompiler: true`), TypeScript `~6.0.3`.
- **State & Storage**: `zustand ^5.0.16`, `@react-native-async-storage/async-storage 2.2.0` (+ `window.localStorage` branch when running on `Platform.OS === 'web'`).
- **Native / Platform Modules**: `expo-location ~58.0.20`, `expo-haptics ~58.0.7`, `expo-image ~58.0.18`, `expo-linear-gradient`, `expo-linking`, `react-native-reanimated 4.7.1`, `react-native-gesture-handler ~3.3.0`.
- **Firebase Check**: **No Firebase SDK or `google-services.json` / `GoogleService-Info.plist` exists anywhere in the project.**
- **Push Notifications Check**: `expo-notifications` is **not installed**; no push notification client exists yet.

---

## 2. Routing & Screen Architecture (`src/app/`)

Root navigator (`src/app/_layout.tsx`) uses `<Stack screenOptions={{ headerShown: false }}>` + global `<BottomTabBar />`:
- `index.tsx`: Multi-brand Home feed (Brand Switcher header: TBH, Crave It, Bawaal Foods + search + banner carousel + 8+1 Loyalty quick badge + categories + bestsellers)
- `explore.tsx`: Menu catalog screen filtered by `activeBrand` & veg/non-veg toggle
- `dish/[id].tsx`: Dish customization / details route
- `search.tsx`: Global search across brand menus
- `cart.tsx`: Brand-isolated cart, coupon input, delivery/GST breakdown
- `checkout.tsx`: Order placement (live Supabase Edge Function path OR 700ms simulated fallback)
- `orders.tsx`: Order history + reorder
- `tracking/[orderId].tsx`: Live/local stage tracker (`Order Placed` -> `Order Confirmed` -> `Preparing Your Food` -> `Out for Delivery` -> `Delivered`)
- `profile.tsx`, `addresses.tsx`, `about.tsx`, `contact.tsx`: Profile, loyalty card (`LoyaltyBanner`), saved addresses, restaurant story, map/phone/WhatsApp links.

---

## 3. Feature-by-Feature Audit (Real vs. Demo)

| Feature | Current Implementation | Real vs. Demo Status |
| :--- | :--- | :--- |
| **Multi-Brand Switcher (`brandStore.ts`, `constants/brandThemes.ts`)** | Supports `'tbh'`, `'crave-it'`, `'bawaal'` (defaults `'tbh'`). Dynamically swaps theme palettes (`veg`/`non-veg`/`crave-it`/`bawaal`), banners, categories, and active cart. | Real Client UI State |
| **Authentication (`customerAuthStore.ts`, `backendApi.ts`)** | `customerAuthApi.requestOtp()` / `verifyOtp()` calls Supabase `/auth/v1/otp` & `/auth/v1/verify` when `EXPO_PUBLIC_SUPABASE_*` env vars are set; **when unconfigured (current default workspace), customer app runs unauthenticated using seeded `Aamir Nawab` / `+91 99191 21513` profile in `userStore.ts`**. | Env-Gated (Mock Default) |
| **Catalog & Images (`menuData.ts`, `brandMenus.ts`)** | Hardcoded **62 TBH dishes** (`menuData.ts` pointing to `https://clinquant-shortbread-e4c92f.netlify.app/images/menu/...`) + **69 dish/category IDs** (`brandMenus.ts` pointing to `https://images.pexels.com/photos/...` for `crave-it` and `https://bawaal-food4.vercel.app/images/food/...` for `bawaal`). `storefrontApi.fetchBrandCatalogAvailability()` optionally overlays sold-out flags from Supabase. | **Hardcoded Local Menu + Optional Live Availability Overlay** |
| **Carts & Pricing (`cartStore.ts`)** | Isolated per-brand carts persisted under `'tbh-multi-brand-carts-v1'`. Calculates `5%` GST (`Math.round(subtotal * 0.05)`) and delivery fee `₹35` (waived above `₹499` or on `FREESHIP`/`MUFTKHOR`/`WOKFREE`). | Client-Side Calculation (plus optional `cart-quote` Edge Function helper in `backendApi.ts`) |
| **Coupons (`cartStore.ts`)** | **11 hardcoded codes**: `ROYAL50`, `DUMFEAST`, `FREESHIP`, `BAWAAL50`, `CHATORA75`, `MUFTKHOR`, `PEHLAPYAR`, `MEETHA60`, `ROLLS50`, `BAWAALCOMBO`, `WOKFREE`. | **Demo Hardcoded Client Logic** |
| **8+1 Loyalty Program (`loyaltyStore.ts`)** | Persisted locally in `'tbh-multi-brand-loyalty-v1'` (`totalOrdersPlaced`, `freeOrdersClaimed`). Every 8 orders unlocks `isNinthOrderFree = true` (`finalPayable = 0` in `checkout.tsx`). | **Demo Local Storage Only** (vulnerable if not synced/enforced server-side) |
| **Addresses & GPS (`LocationModal.tsx`, `userStore.ts`)** | Uses real `expo-location` GPS permission + `reverseGeocodeAsync()`, defaulting fallback to `"Sector G, LDA Colony"` and 6 hardcoded Lucknow delivery zones (`restaurantInfo.ts`). Optional `syncAddresses()` helper in `backendApi.ts`. | Real Device GPS + Local Zone Fallback |
| **Checkout & Payments (`checkout.tsx`)** | When `EXPO_PUBLIC_SUPABASE_*` configured, posts to Edge Function `create-order` and keeps `paymentStatus = 'Pending'` (waiting for server payment webhook). **Bug**: Line 106 passes `outletId: selectedAddr.id` (customer delivery address UUID/id!) instead of a real store `outletId`! **Payment SDK Gap**: No Razorpay native/WebView payment sheet is installed in `package.json`; when unconfigured, `checkout.tsx` waits `700ms` (`setTimeout`) and records an unpaid/mock order locally. | **Live Edge-Function Path Incomplete (No Razorpay Client SDK + Wrong `outletId`) + 700ms Demo Fallback** |
| **Order History & Tracking (`orderStore.ts`, `tracking/[orderId].tsx`)** | Starts with `1` pre-seeded order (`ord-1029` / `BH-8924`). Optionally polls Supabase `/rest/v1/orders` when configured; otherwise stages can advance locally. | Env-Gated + Mock Seed Fallback |

---

## 4. Customer App Files Requiring Changes for Centralized Express + Supabase Integration

1. `src/lib/supabaseClient.ts` & `src/services/backendApi.ts`: Add centralized Express API base URL (`EXPO_PUBLIC_BACKEND_URL`) alongside Supabase Auth/REST calls for menu retrieval, Razorpay order creation/verification, and cart quotes.
2. `src/data/menuData.ts` & `src/data/brandMenus.ts`: Transition from hardcoded arrays + Netlify/Vercel/Pexels URLs to API-driven menu hydration with cached fallback.
3. `src/store/cartStore.ts`: Remove hardcoded coupon list (`applyCoupon`); call backend quote endpoint so Global Offers and pricing rules are authoritative.
4. `src/store/loyaltyStore.ts`: Fetch and verify 8+1 loyalty eligibility from PostgreSQL ledger (`loyalty_ledgers` / user profile) rather than client-writable `AsyncStorage`.
5. `src/app/checkout.tsx`: Fix `outletId: selectedAddr.id` bug by binding an actual brand `outlet_id`; integrate Razorpay checkout flow (`POST /api/orders/create` -> Razorpay modal/WebView -> `POST /api/orders/verify`).
6. `src/components/common/LocationModal.tsx`: Map GPS coordinates / delivery zone to an actual `outlet_id`.
7. `src/app/index.tsx`, `src/app/explore.tsx`, `src/app/orders.tsx`, `src/app/tracking/[orderId].tsx`, `src/app/profile.tsx`: Require/prompt OTP session cleanly before live checkout, sync addresses/order history/push tokens.
