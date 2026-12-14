# Customer Application Integration Changelog (Part 11)

**Target:** Customer Expo Application (`src/`)  
**Principle:** Preserve existing UI, styling, brand switching, and navigation journeys with minimal, non-breaking changes.

---

## 1. Files Added (`src/`)

1. `src/lib/supabaseClient.ts`:
   - Zero-dependency REST/Auth/Function HTTP helper reading public `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
   - Never contains service-role keys or payment secrets.
2. `src/store/customerAuthStore.ts`:
   - Zustand persisted OTP session store (`requestOtp`, `verifyOtp`, `signOut`) compatible with both native (`AsyncStorage`) and web (`localStorage`).
3. `src/services/backendApi.ts`:
   - Typed `customerAuthApi` and `storefrontApi` covering catalog availability (`outlet_product_availability`), `cart-quote`, `create-order`, `verify-payment`, order status mapping (`mapBackendStatusToOrderStage`), reorder sold-out validation (`validateReorderItems`), and address sync.

## 2. Existing Customer Files Modified (`src/`)

1. `src/types/menu.ts`:
   - Added optional backward-compatible fields `variantId?` and `isAvailable?` on `Dish`, optional `outletId?` on `Order`, and `'Failed'` option to `Order.paymentStatus`.
2. `src/store/orderStore.ts`:
   - Extended `createOrder` input options with optional `outletId?`, `backendOrderId?`, `orderNumberOverride?`, and `paymentStatusOverride?`, and added `updatePaymentStatus(id, status)`.
3. `src/app/checkout.tsx`:
   - Connected `handlePlaceOrder` to `storefrontApi.placeVerifiedOrder` when backend env vars are present: requires customer auth session, passes an idempotency key, handles sold-out/offer errors, and keeps `paymentStatus` as `'Pending'` for online payments until verified server-side. Keeps existing local fallback active when env vars are unset.
4. `src/app/orders.tsx`:
   - Updated `handleReorder` to check `storefrontApi.validateReorderItems` when backend is configured so sold-out items are filtered before restoring into the brand cart.
5. `src/app/tracking/[orderId].tsx`:
   - Added background order status & payment status sync via `storefrontApi.fetchOrderStatus` when backend is configured.
6. `src/app/index.tsx` & `src/components/cards/FoodCardVertical.tsx`:
   - Synced outlet-level `soldOutIds` from `outlet_product_availability` when backend is configured and disabled `ADD` with a minimal `SOLD OUT` pill on unavailable dishes.

## 3. Environment Configuration Required for Live Mode

Configure public Expo environment variables (do **not** commit secrets):

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Root `package.json`, `package-lock.json`, `tsconfig.json`, and `app.json` were **not modified**.
