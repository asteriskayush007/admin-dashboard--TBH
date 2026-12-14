# TBH Website Integration (`biryani-heritage-takeaway-website/`)

**Brand Identity:** The Biryani Heritage (`brandSlug = 'tbh'`)  
**Fulfillment Mode Preserved:** Pickup / Takeaway (`fulfillmentType: 'takeaway'`)  
**Backend Target:** Central Multi-Brand Express API (`biryani-heritage-takeaway-website/backend/`) + Supabase PostgreSQL

---

## 1. Architecture Summary

- **Design Preservation:** Retained the existing React Router navigation, Home/Menu/Biryanis/Offers/Cart/Checkout/My Orders/Order Success layouts, theme tokens, and Motion animations without merging or replacing styling.
- **API Client (`src/lib/tbhApi.ts`):**
  - Pins `TBH_BRAND_SLUG = VITE_BRAND_SLUG || 'tbh'` (verified server-side with `ORIGIN_BRAND_MAP` / `FRONTEND_URL` Origin lock).
  - Resolves `GET /api/v1/brands/tbh/config` (active TBH outlet ID + public Razorpay Key ID; no secrets exposed).
  - Loads live catalog (`GET /api/v1/brands/tbh/menu?outletId=...`) and active offers (`GET /api/v1/offers/applicable?brandSlug=tbh&outletId=...`).
  - Runs server-side pricing quotes via `POST /api/v1/cart/quote` (`fulfillmentType: 'takeaway'`).
  - Preserves pickup Razorpay order creation (`POST /api/orders/create`) and payment signature verification (`POST /api/orders/verify`) with printer job queuing (`printer_jobs` + outlet Socket.IO broadcast).
  - Hydrates historical pickup receipts via `fetchMyOrders` and supports Reorder directly into Cart.
- **Menu & Availability Hydration (`src/context/MenuContext.jsx`):**
  - Wraps the app in `src/App.jsx` so `Home.jsx`, `Menu.jsx`, `Biryanis.jsx`, and `FoodCard.jsx` read live pricing, backend product IDs, and outlet-level Sold Out (`is_available === false` / `manual_status === 'sold_out'`) state with graceful fallback if offline.
- **Preserved Pickup / Takeaway Flow:**
  - `src/pages/Checkout.jsx` preserves takeaway time-slot selection, pickup instructions, coupon code propagation (`couponCode` + `outletId`), and Razorpay verification before showing `OrderSuccess`. Failure/dismissal keeps the cart intact for safe retry.

---

## 2. Modified & Added Files

| Path | Role |
| :--- | :--- |
| `biryani-heritage-takeaway-website/.env.example` | Added `VITE_BRAND_SLUG=tbh`, `VITE_BACKEND_URL`, and public key placeholders |
| `biryani-heritage-takeaway-website/src/lib/tbhApi.ts` | Typed TBH central API client (menu, offers, quote, Razorpay pickup checkout, My Orders) |
| `biryani-heritage-takeaway-website/src/context/MenuContext.jsx` | Central menu, outlet config, and Sold Out context provider |
| `biryani-heritage-takeaway-website/src/App.jsx` | Wrapped app routes with `<MenuProvider>` |
| `biryani-heritage-takeaway-website/src/context/CartContext.jsx` | Added `appliedCoupon` and `setAppliedCoupon` state |
| `biryani-heritage-takeaway-website/src/components/FoodCard.jsx` | Bound `backendProductId` and Sold Out disable behavior |
| `biryani-heritage-takeaway-website/src/pages/Home.jsx` | Wired to live menu context |
| `biryani-heritage-takeaway-website/src/pages/Menu.jsx` | Wired to live menu & category filtering |
| `biryani-heritage-takeaway-website/src/pages/Biryanis.jsx` | Wired to live Biryani catalog & availability |
| `biryani-heritage-takeaway-website/src/pages/Offers.jsx` | Renders applicable TBH offers from `/api/v1/offers/applicable` |
| `biryani-heritage-takeaway-website/src/pages/Cart.jsx` | Integrates promo input and server-side `/api/v1/cart/quote` |
| `biryani-heritage-takeaway-website/src/pages/Checkout.jsx` | Preserved Pickup/Takeaway checkout, Razorpay verification, coupon/outlet forwarding, error retry |
| `biryani-heritage-takeaway-website/src/pages/MyOrders.jsx` | Live order lookup (`tbhApi.fetchMyOrders`) and Reorder action |
| `biryani-heritage-takeaway-website/backend/controllers/orderController.js` | Updated legacy `/api/orders/create` & `/verify` for `couponCode`, `outletId`, `applied_offer_id`, and `offer_redemptions` |

---

## 3. Environment Variables (Placeholders Only)

- `VITE_BACKEND_URL=http://localhost:5000`
- `VITE_BRAND_SLUG=tbh`
- `VITE_RAZORPAY_KEY_ID=rzp_test_your_public_key_id`
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (public anon client keys only; service-role & Razorpay secrets live strictly on the backend).
