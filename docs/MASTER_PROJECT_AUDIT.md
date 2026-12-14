# Phase 0 — Master Technical Audit of All Projects

**Audit Mode:** Read-Only Technical Inspection (No source files, packages, lockfiles, configs, or DB schemas modified)  
**Target Business Goal:** Build ONE centralized Supabase PostgreSQL database + evolve The Biryani Heritage Express backend into the shared centralized backend/API service serving **all three websites**, the **React Native Customer App**, and the **Admin Dashboard**, replacing MongoDB as the primary database.

---

## 1. Located Projects in Workspace (`/Users/anshyadav/Desktop/TheBriyaniHeritageApp`)

Note: Source archives (`biryani-heritage-takeaway-website.zip`, `BawaalFood4.zip`, `Crave-It.zip`) are already extracted as directories inside the workspace root; the `.zip` archive files themselves are not present in the workspace.

| # | Project | Workspace Folder | Stack Summary | Current Data / Backend Mode | Brand / Operational Identity |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **TBH Website + Express Backend + Electron Printer** | `biryani-heritage-takeaway-website/` | React 19.2.3 + Vite 7.3.2 (`vite-plugin-singlefile`) + Express 4.21.2 + Mongoose 8.13.2 + Socket.IO 4.8.1 + Electron 33.3.1 | **Real Backend (MongoDB Atlas + Razorpay + Nodemailer + Thermal Print)** with hardcoded 27-item menu in both frontend & backend | **The Biryani Heritage** — Sector G, LDA Colony, Lucknow (`+91 99191 21513`, `heritagethebiryani@gmail.com`) |
| 2 | **The Bawaal Food Website** | `BawaalFood4/` | React 19.0.0 + Vite 6.1.0 + TypeScript 5.7.2 + Tailwind v4 + Framer Motion + GSAP | **Static Storefront (Zero backend / Zero database)** — WhatsApp checkout (`https://wa.me/919919121513`) | **BAWAAAL FOOD** — Same physical Lucknow address (`Power House Chauraha, Opp. Shakuntalam Hotel, Sector G, LDA Colony`), same phone (`+91 99191 21513`), Rolls/Momos/Chinese |
| 3 | **Crave It / `bawaal-foods` Website** | `CraveIt/` | React 19.2.6 + Vite 7.3.7 + TypeScript 5.9.3 + Zustand 5.1.0 + HashRouter (`vite-plugin-singlefile`) | **Mock Multi-Restaurant Prototype** (`setTimeout` simulated API, `OTP 1234`, `localStorage`, hardcoded Pexels images) | **IDENTITY MISMATCH**: Codebase metadata, Logo, Footer, README & copy are branded **`Bawaal Foods`** (`madad@bawaal.food`, `#FFF8EC` Haldi theme, 28 fictional restaurants) — see Section 2 |
| 4 | **Main Customer Mobile App** | Root `src/` (`package.json`, `app.json`) | Expo `~58.0.23` + React Native `0.88.1` + React `19.3.0` + Expo Router `~58.0.30` + Zustand `5.0.16` | **Hybrid**: Local hardcoded catalogs/loyalty (`menuData.ts` 62 items, `brandMenus.ts` 69 IDs) + optional Supabase HTTP client (`src/lib/supabaseClient.ts`) when `EXPO_PUBLIC_SUPABASE_*` env vars are set | Multi-brand shell hosting **`tbh`**, **`crave-it`**, and **`bawaal`** with isolated per-brand carts & 8+1 loyalty banner |
| 5 | **Admin Dashboard (PWA)** | `admin-dashboard/` | React `18.3.1` + Vite `6.0.7` + TypeScript `5.6.3` + Tailwind 3.4 + Zustand 5 + TanStack Query 5 + Zod + Service Worker PWA | **Env-Activated Supabase Client + Edge Functions + Mock Fallback**; contains 9 PostgreSQL SQL migrations & 5 Edge Functions from prior design work (unlinked to live project) | Centralized Multi-Brand Control Plane (`TBH`, `The Bawaal Food`, `Crave It`) + Global Offers |

---

## 2. Critical Project Identity Finding (`CraveIt/` vs `BawaalFood4/`)

Per Audit Requirement #4, `CraveIt/` (extracted from `Crave-It.zip`, originally containing/named `bawaal-foods` in code) was audited before any merge assumption:
- **Verified Codebase Identity of `CraveIt/`**:
  - `CraveIt/index.html`: `<title>Bawaal Foods | Bhookh lagi hai? Bawaal ho jayega</title>`
  - `CraveIt/README.md`: `# Bawaal Foods — A food-ordering front end with a street-food-poster attitude...`
  - `CraveIt/src/components/ui/Logo.tsx`: Renders the wordmark **`bawaal foods`** with a Haldi starburst icon.
  - `CraveIt/src/components/layout/Footer.tsx`: `© 2026 Bawaal Foods.` and `mailto:madad@bawaal.food`.
  - `CraveIt/src/pages/HelpPage.tsx`: Explicitly states `"Bawaal Foods ek demo ordering experience hai. Saare restaurants aur orders kaalpanik hain"`.
  - `CraveIt/src/store/cart.ts` & `user.ts`: Persist keys `bawaal-cart` and `bawaal-user`.
  - `CraveIt/src/data/restaurants.ts`: 28 fictional multi-cuisine restaurants across 10 cities (`BWL-*` order IDs).
- **Verified Identity of `BawaalFood4/`**:
  - Single-kitchen Lucknow brand **`BAWAAAL FOOD`** operating out of the **exact same Lucknow address, opening hours (`6:00 AM - 11:30 PM`), and phone (`+91 99191 21513`)** as **The Biryani Heritage (`biryani-heritage-takeaway-website/`)**, serving Rolls, Momos, Chinese, and Rice & Noodles.
- **Architectural Ruling**:
  1. **DO NOT merge `CraveIt/` with `BawaalFood4/`** — `CraveIt/` is a generic 28-restaurant aggregator template that happens to be named `"Bawaal Foods"`, whereas `BawaalFood4/` is the real companion kitchen brand **`BAWAAAL FOOD`**.
  2. Before `CraveIt/` can serve as the **Crave It** web storefront (`https://venerable-kataifi-f7d90b.netlify.app/`), product stakeholders must confirm whether its brand metadata/wordmark should be rebranded from `"Bawaal Foods"` -> `"Crave It"` and whether it represents a real third cloud-kitchen brand or a multi-kitchen concept.

---

## 3. Real vs. Demo Feature Matrix Across All Five Projects

| Capability | TBH Website & Backend | BawaalFood4 Website | CraveIt Website | Main RN Customer App | Admin Dashboard |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Catalog / Menu** | Demo-style hardcoded `src/data.js` & duplicated `backend/utils/pricing.js` (27 items) | Demo-style hardcoded `src/data/menu.ts` (73 dishes, 4 combos) | Demo hardcoded `dishes.ts` (72) x `restaurants.ts` (28) | Demo `menuData.ts` (62) + `brandMenus.ts` (69) + optional Supabase catalog availability check | Mix: Mock `MOCK_CATALOG_ITEMS` + Supabase `products`/`categories` fetch hooks |
| **Customer Auth** | None (Order tokens saved in browser `localStorage`) | None | **Demo OTP** (`1234` hardcoded in `src/lib/api.ts`) | Dual: Mock local `userStore` + real Supabase Phone OTP adapter (`customerAuthStore.ts`, unconfigured env) | Admin Auth: Mock preview adapter + Supabase Password/JWT RBAC adapter (`authService`) |
| **Prices & Tax** | **Real server pricing** (`utils/pricing.js`, Mon/Thu combo ₹99 else ₹170; `gst = 0`) | Client hardcoded `unitPrice` | Client hardcoded factor * base + 5% GST + ₹5 platform fee | Client hardcoded item prices; optional server quote via Edge Function `cart-quote` | Mock totals + Supabase currency formatting |
| **Coupons / Offers** | Static day-of-week combo (`Combo1` Mon/Thu) — no coupon code engine | 4 static combo bundles — no coupon codes | **Demo** client-side 5 coupons (`BAWAAL50`, etc.) | **Demo** 11 hardcoded codes in `cartStore.ts` + local `8+1` loyalty counter | **Real UI + Schema Ready**: 7-step Global Offers wizard + SQL eligibility RPC |
| **Payments** | **Real Razorpay** (`razorpay.orders.create` + HMAC-SHA256 verification) | Cash/UPI handled manually over WhatsApp | **Demo/Simulated** (accepts any card/UPI format; `setTimeout` order) | `checkout.tsx` calls `create-order` Edge Function when configured; no live RN payment SDK integrated yet; falls back to `700ms` simulated payment | Mock + Supabase `payment_configurations` & `payment_transactions` read views |
| **Order Persistence** | **Real MongoDB Atlas** (`Order` + `Counter` collections) | None (`wa.me` external link only) | Browser `localStorage` (`bawaal-user`) + 3 seeded orders | `AsyncStorage`/`localStorage` (`1` seeded order) or Supabase `orders` table when configured | Mock order store + Supabase `orders` fetch + `admin-order-transition` Edge Function |
| **Receipt Printing** | **Real** Socket.IO (`new-order`) + HTTP polling -> Electron USB ESC/POS | None | None | None | None |
| **Email Receipts** | **Real** Nodemailer Gmail SMTP to customer & seller | None | None | None | None |
| **Sold Out / Inventory** | None | None | None | Client checks `outlet_product_availability` when Supabase configured | **Built UI** (`SoldOutPage.tsx` outlet-scoped) + SQL triggers (`outlet_product_availability`) |

---

## 4. Target Common Backend & Architecture Recommendations

### A. What Currently Works (Real & Proven)
1. **TBH Razorpay Payment Creation & HMAC-SHA256 Signature Verification** (`orderController.js` + Razorpay Checkout popup).
2. **TBH Order Email Notifications** (`emailService.js` via Nodemailer).
3. **TBH Thermal Kitchen Receipt Printing** (`socket.io` real-time push + Electron USB `escpos` printer workflow).
4. **Admin Dashboard PWA & UI Architecture** (`admin-dashboard/`): Brand workspace isolation, RBAC UI, Orders, Outlet-scoped Sold Out UI, 7-step Global Offers wizard, PWA shell + strict non-caching rules.
5. **Centralized Supabase Schema & Edge Functions Foundation** already present in `admin-dashboard/supabase/` (PostgreSQL RLS policies, multi-brand/outlet tables, payment tables, Global Offers tables, and 5 Deno Edge Functions) + Supabase HTTP adapters already scaffolded in `src/services/backendApi.ts` and `admin-dashboard/src/services/api/adminRepositories.ts`.

### B. What Is Currently Demo-Only
1. **All 3 Websites' Catalogs & Prices**: Stored in static `.js`/`.ts` files (TBH duplicates prices in frontend and backend).
2. **`BawaalFood4` Checkout**: Redirects to `wa.me` chat; no server order record, payment, or print job.
3. **`CraveIt` Entire Storefront**: OTP `1234`, Pexels URLs, 28 fictional kitchens, client `setTimeout` orders, simulated cards/wallets.
4. **RN Customer App Default Flow**: Without `EXPO_PUBLIC_SUPABASE_*`, runs purely on local Zustand stores (`AsyncStorage`), static menus (`menuData.ts`, `brandMenus.ts`), local coupon string checks, and a fake `700ms` checkout timeout.
5. **Admin Dashboard Secondary Pages**: `MenuPage`, `CategoriesPage`, `InventoryPage`, `ReorderPage`, `PaymentsPage`, `CustomersPage`, `AnalyticsPage`, `StaffPage`, and `SettingsPage` currently render `ModuleFoundationView` summary views rather than full interactive CRUD tables/forms.

### C. What Moves to Supabase PostgreSQL vs. What Remains in the Central Express Backend

Because the business goal specifies **"The existing The Biryani Heritage Express backend should become the central backend/API service, connected to Supabase instead of MongoDB"**, responsibilities should split cleanly so there is ONE authoritative database (Supabase PostgreSQL) and zero split-brain writes:

| Responsibility | Target Home | Rationale |
| :--- | :--- | :--- |
| **Primary Database, Auth & Storage** | **Supabase PostgreSQL + Supabase Auth + Supabase Storage** | Single source of truth for `brands`, `outlets`, `categories`, `products`, `variants`, `addons`, `outlet_product_availability`, `customers`, `orders`, `order_items`, `global_offers`, `loyalty_ledgers`, `payment_transactions`, RBAC, and product media images. Replaces MongoDB `Order` and `Counter` collections (via PostgreSQL sequences/functions). |
| **Public Menu & Storefront Catalog Reads** | **Central Express API (reading Supabase PostgreSQL)** or RLS-protected Supabase REST cached via Express | Eliminates duplicated hardcoded menus across 4 frontends and supports all 3 brands (`tbh`, `bawaal`, `crave-it`) dynamically. |
| **Authoritative Pricing, Global Offers & 8+1 Loyalty Validation** | **Central Express API** (calling transactional PostgreSQL RPCs via server-side Supabase service-role client) | Fixes TBH's current price-trust/menu duplication bugs, enforces `global_offers` cross-brand rules + `8 paid -> 9th free` loyalty server-side, and computes GST/delivery charges consistently across Web + RN App. |
| **Razorpay Order Creation, Verification & Webhooks** | **Central Express API** (`POST /api/orders/create`, `POST /api/orders/verify`, Razorpay Webhook endpoint) | Express hosts the unified Razorpay gateway routing per-brand merchant keys/secrets on the server with DB idempotency (`unique payment_id`), replacing the TBH-only controller and writing paid orders directly into Supabase PostgreSQL. |
| **Socket.IO Real-Time Kitchen Print Dispatch & Print Queue** | **MUST REMAIN in Central Express Backend** (backed by Supabase `orders.printed` / print-queue table instead of MongoDB) | Supabase Edge Functions are stateless HTTP and cannot maintain persistent WebSocket/Socket.IO connections cleanly for the Electron USB thermal printer app (`printer-app/`) across all 3 brands (`brandId`/`outletId` print routing). |
| **Transactional Emails (Nodemailer / SMTP)** | **Central Express Backend** | Reuses existing `emailService.js` (with brand-aware templates and HTML-escaped inputs) triggered asynchronously after Supabase order confirmation. |
| **Admin Full CRUD & Reporting APIs** | **Central Express Backend** or Supabase RLS + RPCs | Centralizes multi-outlet operations, print re-triggers, refunds, and CSV/analytics queries. |

### D. Which Customer App (`src/`) Files Will Eventually Need Changes
1. **`src/data/menuData.ts` & `src/data/brandMenus.ts`**: Replace static image hosts (`netlify.app` / `vercel.app` / `pexels.com`) and static menu arrays with API-driven catalog queries hydrated from the central Express + Supabase backend (keeping offline cache fallback).
2. **`src/services/backendApi.ts` & `src/lib/supabaseClient.ts`**: Wire the central Express API endpoints (for Razorpay payment order creation, signature verification, and unified menu/order APIs alongside Supabase Auth/Realtime).
3. **`src/store/cartStore.ts`**: Move coupon validation (`applyCoupon`) and delivery fee/tax calculation out of hardcoded client `if/else` branches to server-validated quote calls (`/api/cart/quote` / `cart-quote`).
4. **`src/store/loyaltyStore.ts`**: Sync `totalOrdersPlaced` / `freeOrdersClaimed` and 9th-order free eligibility from the server customer loyalty ledger instead of editable local `AsyncStorage`.
5. **`src/app/checkout.tsx`**: Add real Razorpay Checkout integration for iOS/Android/Web (via backend order creation + server signature verification), replace hardcoded fallback `selectedAddr.id` as `outletId` (line 106 passes delivery address ID as `outletId` — critical bug!), and support server-enforced payment status.
6. **`src/app/index.tsx`, `src/app/explore.tsx`, `src/app/cart.tsx`, `src/app/orders.tsx`, `src/app/tracking/[orderId].tsx`**: Consume live outlet selection, live sold-out state, real order status updates, and server-backed order history.
7. **`src/components/common/LocationModal.tsx`**: Tie selected GPS/area coordinates to an actual `outletId` and outlet serviceability radius.

### E. Key Migration Dependencies & Risks
1. **Unresolved `CraveIt/` Brand Identity**: Confirm before schema seeding whether `CraveIt/` should become the Crave It multi-restaurant/single-brand site (`madad@bawaal.food` -> Crave It) or if `bawaal-foods` is a naming error.
2. **Printer App Dependency on MongoDB**: `printer-app/` does not query MongoDB directly, **but** its polling/completion routes (`/api/orders/unprinted`, `/api/orders/mark-printed`) read/mutate `Order.printed` in MongoDB, and `main.js` lacks the `x-printer-api-key` header! Migrating those two Express endpoints to PostgreSQL fixes DB dependency while keeping `printer-app/` compatible if headers are added.
3. **React Native Razorpay Gap**: `package.json` at workspace root has no `react-native-razorpay` or WebView payment bridge yet; RN currently uses simulated checkout or backend status `Pending`.
4. **Shared Kitchen Address & Outlet Conflict**: TBH and `BawaalFood4` share the exact LDA Colony kitchen (`+91 99191 21513`). Kitchen print receipts (`printer-app/`) must prominently display the **brand header** (`THE BIRYANI HERITAGE` vs `BAWAAAL FOOD` vs `CRAVE IT`) when one printer handles all 3 brands.
5. **Leaked Credentials in Extracted Archive**: Real `MONGODB_URI`, `RAZORPAY_KEY_SECRET`, `SMTP_PASSWORD`, and `PRINTER_API_KEY` exist in unignored `.env` files inside `biryani-heritage-takeaway-website/` — rotate immediately (see [SECURITY_AUDIT.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/SECURITY_AUDIT.md)).
