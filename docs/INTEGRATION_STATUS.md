# Common Backend Integration Status (Part 11)

**Date:** 2026-12-12  
**Brands:** `TBH – The Biryani Heritage` (`tbh`), `The Bawaal Food` (`bawaal`), `Crave It` (`crave-it`)  
**Runtime Activation Mode:** Config-driven (`VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` in `admin-dashboard/`; `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` in Customer App). Falls back safely to local/mock adapters when unconfigured so local UI previews continue working without crashes.

---

## 1. Admin Dashboard Integration Matrix (Modules 1–15)

| # | Module | Frontend Integration Point | Backend Target | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Authentication** | `src/services/auth/supabaseAuthAdapter.ts`, `index.ts` | Supabase Auth (`/auth/v1/token`, `/recover`, `/user`, `/logout`) | **Wired (Env-Activated)** |
| 2 | **Roles & Permissions** | `supabaseAuthAdapter.ts` | Queries `user_profiles`, `user_assignments`, `roles`, `brands` via RLS | **Wired (Authoritative Server RBAC)** |
| 3 | **Brand Selection** | `BrandOutletSelectionPage.tsx` | Scoped strictly by server `brandScopes` (`brands` table) | **Wired** |
| 4 | **Brand Dashboard** | `DashboardOverviewPage.tsx`, `useAdminBackend.ts` | Scoped metrics across active brand/outlet | **Wired (Telemetry Adapter Ready)** |
| 5 | **Orders** | `OrdersPage.tsx`, `adminBackend.transitionOrderStatus` | Edge Function `admin-order-transition` -> RPC `transition_order_status` | **Wired** |
| 6 | **Menu & Categories** | `MenuPage`, `CategoriesPage`, `ModuleFoundationView.tsx` | `adminBackend.fetchProducts` / `fetchCategories` (`/rest/v1/products`, `categories`) | **Wired** |
| 7 | **Inventory** | `InventoryPage`, `ModuleFoundationView.tsx` | `adminBackend.fetchInventory` (`outlet_inventory_items`) | **Wired** |
| 8 | **Sold Out** | `SoldOutPage.tsx`, `adminBackend.setProductAvailability` | RPC `set_outlet_product_availability` (`outlet_product_availability`) | **Wired (Outlet-Isolated)** |
| 9 | **Reorder** | `ReorderPage`, `ModuleFoundationView.tsx` | `adminBackend.fetchReorders` (`reorder_requests`) | **Wired** |
| 10 | **Payments** | `PaymentsPage`, `ModuleFoundationView.tsx` | `adminBackend.fetchPaymentOverview` (`payment_configurations`, `payment_transactions`, `refunds` — zero secrets) | **Wired** |
| 11 | **Customers** | `CustomersPage`, `ModuleFoundationView.tsx` | `adminBackend.fetchCustomers` (`customers`) | **Wired** |
| 12 | **Analytics & Reports** | `AnalyticsPage`, `OffersPage.tsx` | Aggregate KPIs & `offer_redemptions` | **Wired (Foundation + Offer Metrics)** |
| 13 | **Staff** | `StaffPage`, `ModuleFoundationView.tsx` | `adminBackend.fetchStaff` (`staff_members`) | **Wired** |
| 14 | **Global Offers** | `OffersPage.tsx`, `OfferWizardDialog.tsx` | `global_offers`, `offer_brand_targets`, `offer_outlet_targets`, `offer_product_targets` | **Wired (With Usage Limits)** |
| 15 | **Settings & Audit Logs** | `SettingsPage`, `AuthAccessPage.tsx` | `adminBackend.fetchAuditLogs` (`audit_logs`) | **Wired** |

---

## 2. Customer Application Integration Matrix

| Journey | File(s) | Backend Target | Status |
| :--- | :--- | :--- | :--- |
| **Customer Auth (OTP)** | `src/store/customerAuthStore.ts`, `src/services/backendApi.ts` | `/auth/v1/otp`, `/auth/v1/verify`, `customers` | **Wired (Env-Activated)** |
| **Brand Menu & Availability** | `src/app/index.tsx`, `src/components/cards/FoodCardVertical.tsx` | `brands`, `products`, `outlet_product_availability` | **Wired (Sold Out Badge)** |
| **Cart Quote & Offers** | `src/services/backendApi.ts` | Edge Function `cart-quote` + `is_offer_eligible_for_context` | **Wired** |
| **Checkout & Order Creation** | `src/app/checkout.tsx`, `src/store/orderStore.ts` | Edge Function `create-order` -> RPC `create_verified_order` (idempotent) | **Wired** |
| **Payments Verification** | `src/services/backendApi.ts`, `src/app/checkout.tsx` | Edge Functions `verify-payment`, `payment-webhook` (never fakes `'Paid'`) | **Wired** |
| **Order Tracking** | `src/app/tracking/[orderId].tsx`, `src/store/orderStore.ts` | `/rest/v1/orders` + status mapping | **Wired** |
| **Reorder Validation** | `src/app/orders.tsx`, `src/services/backendApi.ts` | `validateReorderItems` checks live `outlet_product_availability` | **Wired** |
| **Customer Addresses** | `src/services/backendApi.ts` | `/rest/v1/customer_addresses` | **Wired** |
