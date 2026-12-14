# Admin Dashboard (`admin-dashboard/`) — Technical Audit

**Project Folder:** `admin-dashboard/` (isolated sub-project inside workspace)  
**Package Name:** `multi-brand-admin-dashboard` v0.1.0 (`private: true`)

---

## 1. Framework, Dependencies & PWA Foundation

- **Stack**: React `18.3.1`, TypeScript `5.6.3`, Vite `6.0.7`, Tailwind CSS `3.4.17`, React Router DOM `6.28.2`, Zustand `5.0.3`, TanStack React Query `5.64.0`, Zod `3.24.1`, Lucide React `0.469.0`.
- **Entry Point & Build**: `admin-dashboard/index.html` -> `src/main.tsx` -> `src/app/App.tsx` + `src/routes/router.tsx`.
- **Theme System (`src/hooks/useTheme.ts`, `src/styles/globals.css`)**: Light theme default (`#ffffff`), Dark theme (`#101217`), persisted cleanly, syncing `<meta name="theme-color">`.
- **PWA Architecture (Part 12)**:
  - `public/manifest.webmanifest` (`FoodOps Multi-Brand Admin`, `standalone`, PNG icons in `public/icons/`).
  - `public/sw.js` with build-time cache version injection (`pwaSwVersionPlugin` in `vite.config.ts`) and strict no-cache security rules for `/auth/`, `/rest/v1/`, `/functions/v1/`, payment/order URLs, and cross-origin calls.
  - `public/offline.html` fallback + `src/stores/pwaStore.ts` + `src/components/common/PwaStatusBar.tsx` disabling online-only mutations offline.

---

## 2. Module Implementation Status (Built UI vs. Foundation Placeholders)

### A. Fully Built Interactive UI Modules
1. **Authentication & Session UI** (`src/features/auth/`):
   - `LoginPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`, `SessionExpiredPage.tsx`, `UnauthorizedPage.tsx`, `AuthAccessPage.tsx`.
   - Dual adapter (`src/services/auth/index.ts`): uses `SupabaseAuthAdapter` when `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` exist, else `MockAuthAdapter` (with non-production role switcher & Zod validation; zero passwords in `localStorage`).
2. **Brand Workspace Selection** (`src/features/workspace/BrandOutletSelectionPage.tsx`):
   - Displays **TBH — The Biryani Heritage**, **The Bawaal Food**, **Crave It**, plus an independent **Global Offers** entry point (never restricted by selected brand/outlet).
3. **Brand Dashboard Overview** (`src/features/dashboard/DashboardOverviewPage.tsx`):
   - KPI cards, telemetry hooks (`useAdminBackend`), mock dataset fallback.
4. **Order Management** (`src/features/orders/OrdersPage.tsx`):
   - Search, payment/order status filters, sort, itemized modal, status timeline, allowed transition controls (`adminBackend.transitionOrderStatus` -> `admin-order-transition` Edge Function or local mock state transition validator), offline mutation guard.
5. **Outlet-Scoped Sold Out Management** (`src/features/sold-out/SoldOutPage.tsx`):
   - Outlet-isolated availability switches (`outlet_product_availability`), manual stock status selector (`in_stock` / `low_stock` / `sold_out`), reason modal, audit timestamps, offline mutation guard.
6. **Global Offers Management** (`src/features/offers/OffersPage.tsx`, `OfferWizardDialog.tsx`, `OfferPerformanceDialog.tsx`):
   - Multi-brand/outlet/product targeting, 7-step offer creation/edit wizard, duplicate/pause/resume/archive actions, date-validity checks, stacking controls, offline mutation guard.
7. **Brands, Outlets & Design System Views**: `BrandsOverviewPage.tsx`, `OutletsOverviewPage.tsx`, `DesignSystemPage.tsx`.

### B. Architecture Foundation Pages (`ModuleFoundationView`) Requiring Rich CRUD UI
The following 9 pages currently render `<ModuleFoundationView />` status shells connected only to read-only list/fetch preview hooks in `src/services/api/adminRepositories.ts`:
- `MenuPage.tsx` (Menu item create/edit/archive & pricing management needed)
- `CategoriesPage.tsx` (Category CRUD & sort ordering needed)
- `InventoryPage.tsx` (Stock quantity adjustment UI needed)
- `ReorderPage.tsx` (Low-stock replenishment workflow UI needed)
- `PaymentsPage.tsx` (Transaction ledger, Razorpay key config UI, refund trigger UI needed)
- `CustomersPage.tsx` (Customer profile, loyalty counter, & order history table needed)
- `AnalyticsPage.tsx` (Cross-brand revenue/order charts & CSV export needed)
- `StaffPage.tsx` (Staff role assignment & invite/deactivation UI needed)
- `SettingsPage.tsx` (Outlet hours, delivery zones, GST/packaging rates, printer pairing UI needed)

---

## 3. Existing Supabase Backend Assets Inside `admin-dashboard/supabase/`

Designed in prior phases (not connected to any hosted Supabase instance yet):
- **9 SQL Migrations** (`admin-dashboard/supabase/migrations/202612120001` through `0009`): Cover `brands`, `outlets`, `roles`, `user_profiles`, `user_assignments`, `categories`, `products`, `product_variants`, `product_addons`, `outlet_inventory_items`, `outlet_product_availability`, `customers`, `customer_addresses`, `orders`, `order_items`, `order_status_history`, `payment_configurations`, `payment_secrets`, `payment_transactions`, `refunds`, `global_offers`, `offer_brand_targets`, `offer_outlet_targets`, `offer_product_targets`, `offer_redemptions`, `loyalty_ledgers`, `staff_members`, `notifications`, `audit_logs`, plus RLS policies and transactional RPCs.
- **5 Edge Functions** (`admin-dashboard/supabase/functions/`): `cart-quote`, `create-order`, `verify-payment`, `payment-webhook`, `admin-order-transition`.
- **Gap vs. New Business Goal**: Per the Master Phase 0 business goal, the **TBH Express backend** (`biryani-heritage-takeaway-website/backend/`) will become the centralized Node/Express API + Socket.IO/printer server connected to Supabase PostgreSQL (rather than relying only on unlinked Edge Functions), so `admin-dashboard/` will also need Express API endpoints for kitchen print re-triggers, Razorpay refunds, and admin CRUD operations where centralized orchestration is preferred.
