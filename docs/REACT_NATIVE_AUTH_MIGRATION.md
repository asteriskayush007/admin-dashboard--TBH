# React Native Customer App Authentication Migration (`src/`)

**Auth Provider:** Supabase Auth (Phone OTP via Central Express API `/api/v1/auth/customer/*` + JWT validation `/api/v1/auth/me`)

---

## 1. Audit Comparison (Before vs. After)

| Area | Previous State | Phase 6 Migration |
| :--- | :--- | :--- |
| **Sign-In / Registration** | `requestOtp` / `verifyOtp` existed in `customerAuthStore.ts` only against direct Supabase endpoints; unconfigured/default app used hardcoded guest `Aamir Nawab` (`+91 99191 21513`) and allowed checkout without auth when env vars were missing. | Added reusable [PhoneOtpModal.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/components/common/PhoneOtpModal.tsx) accessible from both [profile.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/profile.tsx) and [checkout.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/checkout.tsx). Calls central `POST /api/v1/auth/customer/otp` & `/verify` (with direct Supabase fallback when Express URL is unset). Zero demo OTPs. |
| **Session Persistence & Validation** | JWT persisted in `AsyncStorage` / `localStorage` (`tbh-customer-auth-v1`) without checking expiration on boot. | Added `restoreSession()` in [customerAuthStore.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/store/customerAuthStore.ts) invoked in [\_layout.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/_layout.tsx) calling `GET /api/v1/auth/me`. Invalid/expired sessions sign out cleanly instead of keeping stale state. |
| **Profile, Addresses & Favorites Sync** | Seeded fake `Royal Patron` / `Aamir Nawab` records, never deleted remotely or persisted favorites. | On sign-in & boot, `hydrateFromBackend()` loads customer profile, addresses (`/api/v1/customers/me/addresses`), notifications, and `customer_favorites`; [addresses.tsx](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/app/addresses.tsx) syncs remote add & delete. |
| **8+1 Loyalty Tracking** | Strictly client-side AsyncStorage counter in [loyaltyStore.ts](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/src/store/loyaltyStore.ts). | Added `syncFromBackend()` reading PostgreSQL loyalty ledger summary (`completedInCycle`, `isNinthOrderFree`) from `/auth/customer/verify`, `/auth/me`, and `/customers/me`; server `/cart/quote` and `/orders` enforce eligibility (`LOYALTY_NOT_ELIGIBLE`). |
| **Logout Cleanup** | `signOut()` did not clear personal addresses, orders, loyalty counts, or notifications. | `signOut()` calls `clearSessionData()`, `clearSessionOrders()`, and `resetLoyalty()` cleanly alongside `/auth/v1/logout`. |

---

## 2. Backward Compatibility & Old Account Mapping

- Upon Phone OTP verification, `/api/v1/auth/customer/verify` resolves or creates the canonical PostgreSQL `customers` record by `auth_user_id` / normalized E.164 phone (`getOrCreateCustomerByPhone`), bringing existing order history (`GET /api/v1/orders`) and accumulated 8+1 loyalty rewards into `useOrderStore` and `useLoyaltyStore` automatically.
- Legacy hardcoded sample name/phone strings (`Aamir Nawab`, `9919121513`) were removed from `userStore.ts`, `addresses.tsx`, and `checkout.tsx`.
