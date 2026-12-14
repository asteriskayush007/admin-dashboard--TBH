# Phase 4 — Admin Dashboard Central Backend Integration Report

**Dashboard Project:** `admin-dashboard/`  
**Central Express API:** `biryani-heritage-takeaway-website/backend/`  
**Database & Auth:** Supabase Auth + PostgreSQL (via Central Express API + Anon RLS fallback)

---

## 1. Security & Architecture Guarantees

1. **Zero Service-Role Keys in Frontend:** `admin-dashboard/src/lib/apiClient.ts` and `admin-dashboard/src/lib/supabaseClient.ts` use exclusively `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_CENTRAL_API_URL`, authenticating operators with their Supabase Auth JWT (`Bearer <access_token>`).
2. **Server-Verified 5-Role RBAC Matrix (`types/auth.ts`, `lib/permissions.ts`, `supabaseAuthAdapter.ts`, `middleware/auth.js`):**
   - `super_admin` (**Super Admin**): Cross-brand operational & security control.
   - `brand_admin` (**Brand Admin**): Brand-isolated catalog, outlets, orders, payments, staff, offers, and analytics.
   - `outlet_manager` (**Outlet Manager**): Outlet-scoped orders, inventory, Sold Out, customers, staff, and outlet settings.
   - `kitchen_staff` (**Kitchen Staff**): Outlet prep order status transitions, manual thermal reprint dispatch, and outlet Sold Out toggles (with customer phone/PII masked server-side by `shapeAdminOrder`).
   - `offer_manager` (**Offer Manager**): Independent cross-brand Global Offers manager & offer redemption analytics (blocked `403` from Menu/Payments).
3. **Reload & Server Resync:** `AdminShell` runs `refreshServerPermissions()` on mount so browser refreshes re-verify active roles, permissions, and brand/outlet assignments against PostgreSQL rather than trusting cached storage.
4. **No Invented Outlets:** `SupabaseWorkspaceAdapter` queries `brands` and `outlets` directly from PostgreSQL and shows ONLY real database outlets under each of the 3 brands (`TBH – The Biryani Heritage`, `The Bawaal Food`, `Crave It`), plus the independent `Global Offers` module.

---

## 2. Connected Admin Modules

| Module | Route | Frontend Implementation | Backend / Storage Integration |
| :--- | :--- | :--- | :--- |
| **Authentication & Access** | `/login`, `/auth` | `LoginPage.tsx`, `AuthAccessPage.tsx`, `SupabaseAuthAdapter` | Supabase Auth + `GET /api/v1/auth/me` |
| **Workspace Selection** | `/select-workspace` | `BrandOutletSelectionPage.tsx`, `SupabaseWorkspaceAdapter` | `GET /api/v1/brands`, `GET /api/v1/outlets` |
| **Dashboard Overview** | `/` | `DashboardOverviewPage.tsx` | Live KPIs from `/api/v1/admin/orders`, `/api/v1/admin/products`, `/api/v1/inventory/outlets/:id/availability` |
| **Categories CRUD** | `/categories` | `CategoriesPage.tsx` | `GET/POST /api/v1/admin/categories`, `PATCH/DELETE /api/v1/admin/categories/:id` |
| **Menu, Variants, Add-ons & Images** | `/menu` | `MenuPage.tsx` | `GET/POST/PATCH/DELETE /api/v1/admin/products`, `PATCH /api/v1/admin/variants/:id`, `/api/v1/admin/addon-groups`, `/api/v1/admin/addons`, Supabase Storage (`product-images` bucket) |
| **Outlet Inventory** | `/inventory` | `InventoryPage.tsx` | `GET/POST /api/v1/inventory/outlets/:outletId/items`, `PATCH /api/v1/inventory/items/:id` |
| **Sold Out & History** | `/sold-out` | `SoldOutPage.tsx` | `POST /api/v1/inventory/outlets/:outletId/sold-out`, `GET /api/v1/inventory/outlets/:outletId/sold-out-history` |
| **Reorder Management** | `/reorder` | `ReorderPage.tsx` | `GET/POST /api/v1/inventory/outlets/:outletId/reorders` |
| **Orders & Printer Queue** | `/orders` | `OrdersPage.tsx` | `GET /api/v1/admin/orders` (role PII masked), `POST /api/v1/admin/orders/:id/transition`, `POST /api/v1/admin/orders/:id/reprint` |
| **Global Offers** | `/offers` | `OffersPage.tsx`, `OfferWizardDialog.tsx`, `OfferPerformanceDialog.tsx` | `GET/POST/PATCH /api/v1/offers`, `PATCH /api/v1/offers/:id/status`, `GET /api/v1/offers/:id/redemptions`, `GET /api/v1/offers/analytics/summary` |
| **Payments Overview** | `/payments` | `PaymentsPage.tsx` | `GET /api/v1/admin/payments` (public key IDs only, zero secrets) |
| **Reports & Analytics** | `/analytics` | `AnalyticsPage.tsx` | `GET /api/v1/admin/reports/sales` (by brand, by outlet, date-wise) |
| **Staff & Permissions** | `/staff` | `StaffPage.tsx` | `GET/POST/PATCH /api/v1/admin/staff` + 5-role permission matrix |
| **Customers** | `/customers` | `CustomersPage.tsx` | `GET /api/v1/admin/customers` (`customers:view`) |
| **Outlet Settings & Audit Trail** | `/settings` | `SettingsPage.tsx` | `PATCH /api/v1/admin/outlets/:id/settings`, `GET /api/v1/admin/audit-logs` |

---

## 3. Shared Frontend Architecture (`admin-dashboard/src/`)

- **API Client & Storage Upload:** `src/lib/apiClient.ts` (`apiClient`, `CentralApiError`, `uploadProductImageToStorage`)
- **Zod Validation Schemas:** `src/schemas/adminSchemas.ts` + `src/features/offers/offerSchemas.ts` + `src/features/auth/schemas.ts`
- **TanStack Query & Mutation Hooks:** `src/hooks/useAdminQueries.ts`, `src/hooks/useAdminMutations.ts` (automatic cache invalidation + `toastStore` error/success feedback)

---

## 4. Verification Status & Honest Environment Boundary

- **Admin Dashboard Typecheck & Build (`npm run typecheck && npm run build`):** Passed (`tsc --noEmit` + `tsc -b` + `vite build` in `5.19s`, 0 errors).
- **Central Express Backend Integration Tests (`npm test`):** **14/14 passing** (`2` suites, `0` failures, `0` skipped), verifying Category CRUD, Product + Variant Price + Add-on CRUD, Outlet-isolated Sold Out + History (`sold_out_records`), Role-based Order PII masking & transitions, Independent Global Offers creation/targeting/status/redemptions, Payments & Sales Reports, and 5-role RBAC enforcement against `InMemoryPlatformRepository`.
- **Live Cloud DB Persistence Note:** Live browser-to-Supabase end-to-end persistence testing requires populating `SUPABASE_SERVICE_ROLE_KEY` inside `biryani-heritage-takeaway-website/backend/.env` and network access to the configured Supabase project; offline tests verified full persistence logic against the Express repository layer and UI build integrity.
