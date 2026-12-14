# Phased Backend & Client Migration Plan

**Prepared by:** Senior Software Architect, Backend Architect & Database Analyst  
**Date:** 2026-12-12  
**Status:** Planning Document Only (Do NOT execute migrations until Part 10+ approval & Website ZIP review)

---

## 1. Existing Verified Functionality

- **Customer App (`src/`):** Fully functional client prototype with multi-brand UI (`tbh`, `crave-it`, `bawaal`), per-brand carts, 8+1 loyalty UI, address picker, checkout UI, order history, and 1-tap reorder — backed strictly by local TypeScript files and `AsyncStorage`/`localStorage`.
- **Admin Dashboard (`admin-dashboard/`):** Fully stabilized React/TypeScript/Vite frontend shell with auth UI + `AuthService` interface, simplified 3-brand + independent Global Offers selection flow, 8-KPI dashboard, Order Management lifecycle UI, outlet-isolated Sold Out UI, and 7-step Global Offers wizard — backed strictly by mock stores/adapters.
- **Websites:** Hosted externally (`clinquant-shortbread-e4c92f.netlify.app`, `venerable-kataifi-f7d90b.netlify.app`, `bawaal-food4.vercel.app`); **Website Source ZIP Pending**.

---

## 2. Missing Functionality

1. Production Supabase / PostgreSQL project provisioning, migrations, seed scripts, and RLS policies.
2. Media asset migration off third-party website hosts into managed CDN/Object Storage.
3. Auth integration (Customer OTP + Admin email/password/MFA) and role assignment seeding.
4. Authoritative Pricing, Offer, Loyalty, Order, and Payment Webhook Edge Functions.
5. Customer App API adapter layer + Push Notifications.
6. Website codebase parity audit & API switch-over (blocked on website ZIP).

---

## 3. Recommended Migration & Implementation Sequence

### Phase A — Pre-Migration Discovery (Mandatory Gate)
1. Collect and audit the **Website Source ZIP(s)** to inventory any live traffic, existing schemas, payment keys, or SEO URLs.
2. Confirm business rules (outlet list per brand, 8+1 cross-brand vs. per-brand rule, tax/delivery configuration, payment gateway MIDs).

### Phase B — Database, Auth & Media Foundation
1. Provision isolated Postgres/Supabase environments (`dev`, `staging`, `prod`).
2. Create core schema (`brands`, `outlets`, `categories`, `dishes`, `dish_variants`, `outlet_dish_availability`, `inventory_items`, `customers`, `customer_addresses`, `orders`, `order_items`, `order_status_history`, `offers`, `offer_*_targets`, `loyalty_ledger`, `admin_users`, `admin_assignments`) + RLS policies.
3. Migrate static dish/category/banner images (`menuData.ts`, `brandMenus.ts`, `banners.ts`, `categories.ts`) into managed Storage buckets (`brand-assets/{brand_slug}/...`) and seed the audited catalog.

### Phase C — Admin Dashboard Backend Wiring (`admin-dashboard/`)
1. Implement `SupabaseAuthAdapter` replacing `MockAuthAdapter` (keeping `AuthService` contract).
2. Wire `/v1/admin/*` endpoints into `OrdersPage`, `SoldOutPage`, `OffersPage`, and remaining foundation modules (`Menu`, `Categories`, `Inventory`, `Reorder`, `Payments`, `Customers`, `Analytics`, `Staff`, `Settings`).
3. Enable Realtime subscriptions on `orders` and `outlet_dish_availability` so outlet dashboards update live.

### Phase D — Checkout, Offer Engine & Payment Gateway
1. Implement deterministic server-side Quote/Offer/Loyalty engine (removing client trust from coupons & 8+1 free orders).
2. Integrate payment gateway (`/v1/payments/create-session` + HMAC-verified `/v1/payments/webhook/:provider` with idempotency).
3. Test end-to-end sandbox payments, cancellations, refunds, and concurrent loyalty claims.

### Phase E — Customer App & Website Cutover
1. Add API client + React Query/Zustand hydration to `src/` with graceful fallback/cache during initial rollout.
2. Map all 7 backend order statuses (`pending`..`cancelled`) cleanly in `tracking/[orderId].tsx` and add push notifications.
3. Update websites (post-ZIP audit) to point to the same `/v1/storefront/*` APIs.
4. Decommission client-side hardcoded promo lists, static demo orders (`ord-1029`), and external demo image links.

---

## 4. Risks and Dependencies

| Risk | Severity | Mitigation |
| :--- | :--- | :--- |
| Website ZIP contains live DB / orders not yet seen | **High** | Audit ZIP before running production schema cutover; build one-time ETL import if historical customers/orders exist. |
| Client-side 8+1 loyalty count on existing app installs | **Medium** | Decide whether to reset counters on server launch or run a one-time verified migration/welcome bonus; never trust client `AsyncStorage` blindly. |
| External image URLs (`netlify.app` / `vercel.app` / Pexels) break | **Medium** | Re-host all approved menu & banner assets in managed Storage before shipping production app builds. |
| Multi-brand order/offer cross-contamination | **High** | Enforce composite FKs, RLS policies on `brand_id`/`outlet_id`, and `reconcileTargetingForBrands` validation server-side too. |
| Payment webhook retries / double order creation | **High** | Enforce unique `idempotency_key` on orders and `provider_event_id` on `payment_transactions`. |

---

## 5. Questions Requiring Business Confirmation

1. Will there be separate staging and production cloud projects from Day 1?
2. Does any existing website or WhatsApp workflow have historical customer/order data that must be imported?
3. What is the rollout strategy for the Expo mobile app (App Store / Play Store update cadence, EAS Build channels)?
4. Who are the initial Super Admins and per-brand/per-outlet managers to seed during Phase B?
