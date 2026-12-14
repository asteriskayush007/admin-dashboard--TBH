# The Bawaal Food Website Integration (`BawaalFood4/`)

**Brand Identity:** The Bawaal Food (`brandSlug = 'bawaal'`)  
**Fulfillment Mode:** Delivery (`fulfillmentType: 'delivery'`)  
**Backend Target:** Central Multi-Brand Express API (`/api/v1/*`) + Supabase PostgreSQL + Supabase Phone OTP Auth

---

## 1. Architecture Summary

- **Design Preservation:** Retained the existing visual theme, Framer Motion animations, `Navbar`, `HomePage`, `MenuPage`, `CombosPage`, `ProductModal`, and slide-out `CartDrawer` experience while adding `MyOrdersPage` and `ProfilePage`.
- **API Client (`src/lib/bawaalApi.ts`):**
  - Pins `BAWAAL_BRAND_SLUG = 'bawaal'`.
  - Connects to `/api/v1/brands/bawaal/config`, `/api/v1/brands/bawaal/menu`, `/api/v1/offers/applicable`, `/api/v1/auth/customer/otp`, `/api/v1/auth/customer/verify`, `/api/v1/customers/me` (profile & addresses CRUD), `/api/v1/cart/quote`, `/api/v1/orders`, and `/api/v1/payments/razorpay/verify`.
- **State & Auth (`src/context/StoreContext.tsx`):**
  - Replaces static catalog/coupons and previous WhatsApp (`wa.me`) redirect ordering with real Supabase Phone OTP session tokens (`bawaal_jwt` / user hydration), live catalog & combo loading, outlet-aware Sold Out enforcement, and saved customer addresses.
- **Checkout & Payment (`src/components/CartDrawer.tsx`):**
  - Runs authoritative server quotes (`/api/v1/cart/quote`) including promo validation.
  - Creates verified backend orders (`POST /api/v1/orders`) with idempotency keys and executes Razorpay Checkout (`POST /api/v1/payments/razorpay/verify` required before order confirmation) or COD (`cod_enabled` per brand payment config).
- **Orders, Tracking & Profile (`src/pages/MyOrdersPage.tsx`, `src/pages/ProfilePage.tsx`):**
  - Added `/orders` for live order history, status tracking, and Reorder into cart.
  - Added `/profile` for Phone OTP sign-in, customer profile updates, and delivery address creation/deletion.

---

## 2. Modified & Added Files

| Path | Role |
| :--- | :--- |
| `BawaalFood4/.env.example` | Public client configuration placeholders (`VITE_BRAND_SLUG=bawaal`, `VITE_BACKEND_URL`, `VITE_RAZORPAY_KEY_ID`, `VITE_SUPABASE_*`) |
| `BawaalFood4/src/lib/bawaalApi.ts` | Central backend API client for The Bawaal Food |
| `BawaalFood4/src/context/StoreContext.tsx` | Live catalog, offers, outlet config, and customer OTP session provider |
| `BawaalFood4/src/context/CartContext.tsx` | Cart items with backend product/variant IDs, coupon state, and reorder helper |
| `BawaalFood4/src/context/RouterContext.tsx` | Added routes for `orders` and `profile` |
| `BawaalFood4/src/components/Navbar.tsx` | Navigation links to My Orders and Profile/OTP Login |
| `BawaalFood4/src/components/ProductModal.tsx` | Variant pricing & Sold Out disable enforcement |
| `BawaalFood4/src/components/CartDrawer.tsx` | Replaced WhatsApp order handoff with OTP gate, server `/cart/quote`, Razorpay/COD checkout |
| `BawaalFood4/src/pages/HomePage.tsx` | Hydrated with live Bawaal Food menu/offers |
| `BawaalFood4/src/pages/MenuPage.tsx` | Live catalog + Sold Out badges & filtering |
| `BawaalFood4/src/pages/CombosPage.tsx` | Live combos & availability enforcement |
| `BawaalFood4/src/pages/MyOrdersPage.tsx` | Authenticated order history, tracking badges, and Reorder |
| `BawaalFood4/src/pages/ProfilePage.tsx` | Phone OTP sign-in, profile editing, saved address management |
| `BawaalFood4/src/App.tsx` | Wrapped app with `<StoreProvider>` and mounted new pages |
