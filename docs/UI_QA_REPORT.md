# Part 8 — Admin Dashboard UI QA & Stabilization Report

**Audit Date:** 2026-12-12  
**Target Project:** `admin-dashboard/` (isolated Vite + React + TypeScript application)  
**Serverless / Backend Status:** Mock data & mock adapters only (`NO_BACKEND_OR_SECRETS_FOUND`)

---

## 1. Executive Summary

A full code audit, UI stabilization pass, live Chrome DevTools QA pass (`http://127.0.0.1:4173/`), responsive layout check, TypeScript compilation, production build, and Git isolation check were performed on `admin-dashboard/`.

- **TypeScript (`npm run typecheck`)**: **PASS** (`tsc --noEmit`, 0 errors)
- **Production Build (`npm run build`)**: **PASS** (`tsc -b && vite build`, 1734 modules, `dist/index.html` 0.48 kB, `dist/assets/index-BmIvgAgx.css` 33.67 kB, `dist/assets/index-Ssc4ROsB.js` 552.04 kB)
- **Linting / Unit Tests**: Not configured in `admin-dashboard/package.json` (`scripts` contains `dev`, `build`, `typecheck`, `preview`).
- **Live Browser Console**: **0 console errors**, **0 console warnings** across all tested routes.

---

## 2. Modules Tested

| Module | Component / Location | Functional Verification | Status |
| :--- | :--- | :--- | :--- |
| Auth & Access Boundary | `LoginPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `SessionExpiredPage`, `UnauthorizedPage`, `AuthAccessPage` | Required field & password match validation, show/hide password, mock preview sign-in, sign-out redirect, RBAC route guards | **PASS** |
| Brand Selection | `BrandOutletSelectionPage` | Renders 3 primary cards (`TBH – The Biryani Heritage`, `The Bawaal Food`, `Crave It`) + independent `Global Offers` section without invented outlet/zone/city clutter | **PASS** |
| Brand Dashboard | `DashboardOverviewPage` | Opens directly per selected brand; computes all 8 mock KPI cards (`Total Orders`, `Pending Orders`, `Preparing Orders`, `Completed Orders`, `Cancelled Orders`, `Today's Revenue`, `Average Order Value`, `Active Menu Items`) and order pipeline chart | **PASS** |
| Order Management | `OrdersPage`, `useMockOrdersStore`, `orderTransitions` | Search, status & payment filters, column sorting (`Order ID`, `Total`, `Order Date`), Order Details + Status Timeline modal, backend-ready transition guards | **PASS** |
| Sold Out Management | `SoldOutPage`, `useOutletAvailabilityStore` | Brand/outlet-isolated `${scope}::${itemId}` state; marking `Paneer Tikka` Sold Out in TBH verified NOT to affect `The Bawaal Food`; search, category/stock filters, sorting, manual & auto placeholder badges | **PASS** |
| Global Offers | `OffersPage`, `OfferWizardDialog`, `OfferPerformanceDialog`, `useGlobalOffersStore` | Accessible directly before selecting a brand; KPI summary, performance chart & modal, 7-step Create/Edit wizard, search/filter/sort, pause/resume/duplicate/archive rules | **PASS** |
| Outlet Workspace Foundations | `MenuPage`, `CategoriesPage`, `InventoryPage`, `ReorderPage`, `PaymentsPage`, `CustomersPage`, `AnalyticsPage`, `StaffPage`, `SettingsPage` | Render inside `AdminShell` with breadcrumbs and active brand workspace context | **PASS (Foundation Views)** |
| Design System | `DesignSystemPage`, `ThemeToggle` | Light default verified; Dark theme toggle persists across page reloads | **PASS** |

---

## 3. Routes Tested

- Public auth routes: `/login`, `/forgot-password`, `/reset-password`, `/session-expired`, `/unauthorized`
- Selection hub: `/select-workspace`
- Outlet/Brand-scoped workspace (`OutletContextGuard` + `ProtectedRoute`): `/`, `/orders`, `/menu`, `/categories`, `/inventory`, `/sold-out`, `/reorder`, `/payments`, `/customers`, `/analytics`, `/staff`, `/settings`
- Outlet-independent Global Offers (`ProtectedRoute` + `PermissionRoute`): `/offers`
- Cross-brand & UI governance: `/auth`, `/design-system`

No dead links or unhandled route errors were observed.

---

## 4. Build & Technical Check Results

Ran inside `admin-dashboard/` after final stabilization edits:

- `npm run typecheck` (`tsc --noEmit`): **Passed** (exit code `0`)
- `npm run build` (`tsc -b && vite build`): **Passed** (exit code `0`, `✓ built in 5.09s`, 1734 modules transformed)
- `lint` / `test`: Not configured in `admin-dashboard/package.json` (flagged under Remaining Limitations).

---

## 5. Responsive Testing Results

Verified in Chrome DevTools via viewport resizing/emulation and full-page screenshots at `http://127.0.0.1:4173/`:

- **Desktop (`1440×900`)**: Collapsible sidebar toggles between `256px` and `72px` icon rail (`md:w-[72px]`); zero horizontal page overflow.
- **Tablet (`768×1024`)**: Sidebar (`256px`) + main pane (`512px`) fit `768px` cleanly; Topbar wraps neatly into 2 rows; tables scroll inside card containers without page overflow.
- **Mobile (`390×844`)**: `main` width stays `390px`; hamburger trigger opens `MobileNavDrawer` (`Mobile navigation` dialog); navigation to `/orders` and `/sold-out` scrolls tables horizontally inside `.overflow-x-auto` containers without overflowing the viewport.

---

## 6. Bugs Discovered and Fixed

1. **Missing Breadcrumb Navigation**:
   - *Issue*: `AdminShell` lacked breadcrumb navigation linking back to Brand Selection and showing the active brand/page path.
   - *Fix*: Created `src/components/common/Breadcrumbs.tsx` and mounted it inside `src/components/layout/AdminShell.tsx`, displaying `Brands > Global Offers (Cross-Brand)` on `/offers` and `Brands > {Active Brand} > {Page}` inside brand workspaces.
2. **Potential Cross-Brand Filter / Modal Leakage on Brand Switch**:
   - *Issue*: Switching brands via Topbar could retain stale modal selections (`selectedOrderId`, `pendingSoldOutItem`) or search/category filters from the previous brand.
   - *Fix*: Added `useEffect` resets keyed to `[selectedBrandId, selectedOutletId]` in `OrdersPage.tsx` and `SoldOutPage.tsx`.
3. **Missing Table Sorting Controls**:
   - *Issue*: Tables on `/orders`, `/sold-out`, and `/offers` supported search and filters but lacked interactive column sorting.
   - *Fix*: Added sortable column headers (`Order ID`, `Total`, `Order Date` in `OrdersPage.tsx`; `Product & SKU`, `Available / Sold Out` in `SoldOutPage.tsx`; `Offer & Code`, `Validity`, `Status` in `OffersPage.tsx`).
4. **Topbar Notifications Brand-Scope Fallback**:
   - *Issue*: When operating in brand-direct mode (`selectedOutletId === null`), Topbar notifications skipped pending mock orders and scoped sold-out alerts.
   - *Fix*: Updated `Topbar.tsx` `mockNotifications` to fall back cleanly to `selectedBrandId`.
5. **Empty/Misleading Subtitle Copy in Brand-Direct Mode** *(found in live browser QA & fixed post-QA)*:
   - *Issue*: `/orders` subtitle showed `active outlet ()`, `/sold-out` Sold Out dialog showed `Applies ONLY to  ()`, and `ModuleFoundationView` showed `No outlet workspace selected` when entering a brand directly without picking a sub-outlet.
   - *Fix*: Updated `OrdersPage.tsx`, `SoldOutPage.tsx`, and `ModuleFoundationView.tsx` to fall back cleanly to `selectedBrandName` / `scopeKey` when `selectedOutletId` is null, and re-verified with `npm run typecheck` + `npm run build`.

---

## 7. Remaining Limitations

1. **Mock Data Only**: All orders, offers, catalog availability, and auth sessions remain static/in-memory/browser-storage mock data with no backend or payment processing.
2. **Post-Copy-Edit Browser Re-run**: The 3 subtitle copy fixes applied after the live Chrome DevTools pass were verified via `npm run typecheck` and `npm run build` rather than re-launching the full interactive browser walkthrough.
3. **Linting & Test Runner Not Yet Configured**: `eslint` and automated unit/E2E test scripts (`vitest` / `playwright`) are not yet added to `admin-dashboard/package.json`.
4. **Bundle Chunk Size Notice**: Vite noted `dist/assets/index-Ssc4ROsB.js` (`552.04 kB`) exceeds the default `500 kB` chunk warning threshold; route-level `React.lazy` code-splitting can be added in a future optimization pass.
5. **DevTools Form Field Accessibility Hint**: Chrome DevTools logged 3 non-error `[issue]` hints recommending `id`/`name` attributes on inline table filter inputs/checkboxes without explicit `<label for>`.
6. **Module Depth**: `Menu`, `Categories`, `Inventory`, `Reorder`, `Payments`, `Customers`, `Analytics`, `Staff`, and `Outlet Settings` are UI foundation views awaiting dedicated workflow phases; `Topbar` also retains the secondary `Outlet Switcher` dropdown from earlier phases for compatibility until audited outlet directories are integrated.

---

## 8. Isolation Audit Results

- `git status --short -- package.json package-lock.json tsconfig.json app.json admin-dashboard/`:
  - Parent `package.json`, `package-lock.json`, `tsconfig.json`, and `app.json` are **unmodified**.
  - All admin dashboard work remains strictly inside untracked `admin-dashboard/`.
- `grep -rnE "supabase|createClient|sk_live|pk_live|STRIPE|RAZORPAY" admin-dashboard/src/`:
  - Returned `NO_BACKEND_OR_SECRETS_FOUND` — zero Supabase clients, production credentials, payment gateways, or backend connections exist.
