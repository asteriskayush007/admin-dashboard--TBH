# Phase 1 — Phased Migration Strategy (MongoDB + Static Apps -> Supabase + Central Express)

**Goal:** Transition all 5 projects cleanly onto ONE Supabase PostgreSQL database and ONE evolved Express backend (`biryani-heritage-takeaway-website/backend/`) with zero data loss, zero customer downtime during TBH cutover, and zero secret leaks.

---

## 1. Pre-Migration Prerequisites & Decisions Required

Before touching code or running any schema migrations:
1. **Rotate Exposed Credentials (`SECURITY_AUDIT.md`)**: Rotate `MONGODB_URI`, `RAZORPAY_KEY_SECRET`, `SMTP_PASSWORD`, and `PRINTER_API_KEY`; add `.env` to root `.gitignore`; remove real `RAZORPAY_KEY_ID` from `backend/.env.example`.
2. **Confirm `CraveIt/` Project Identity**: Confirm whether `CraveIt/` (`bawaal-foods` prototype) is to be rebranded as **`Crave It`** (`crave-it`) and whether its production catalog is single-brand dishes (`brandMenus.ts` style) or multi-kitchen outlets.
3. **Confirm Billing & Tax Policy Across Brands**: Align GST rates (`TBH` currently `0%` in `pricing.js` vs `5%` displayed in `emailService.js`, `CraveIt`, and RN App) and delivery/packaging fees per brand via `brands.gst_rate_bps` and `outlets.base_delivery_fee_paise`.

---

## 2. Step-by-Step Execution Sequence (Do Not Implement Until Approved)

### Phase M1 — Database Provisioning & Seed Data (Supabase PostgreSQL)
1. Provision hosted Supabase project; store `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and Razorpay/SMTP secrets in server vault / hosting secrets only.
2. Reconcile & deploy unified SQL migrations (adapting the existing foundation in `admin-dashboard/supabase/migrations/202612120001`–`0009` with the Phase 1 additions: `outlet_operating_hours`, `outlet_service_areas`, `product_images`, `sold_out_records`, `customer_favorites`, `order_item_addons`, `payment_webhook_events`, `printer_jobs`, `user_brand_access`, `user_outlet_access`).
3. Create Supabase Storage buckets (`menu-media`, `offer-banners`) and migrate dish images from local `public/images/`, `netlify.app`, `vercel.app`, and `pexels.com`.
4. Seed Master Brands (`tbh`, `bawaal`, `crave-it`), LDA Colony Outlets (`TBH-LCKO-01`, `BWL-LCKO-01`, and `Crave It` initial outlet), operating hours (`6:00 AM – 11:30 PM`), full audited menus (27 TBH + 73 BawaalFood4 + CraveIt catalog), and active Global Offers (`ROYAL50`, `BAWAAL50`, Mon/Thu `Biryani + Coke Combo` product-specific rule, etc.).

### Phase M2 — Evolve TBH Express Backend (`biryani-heritage-takeaway-website/backend/`)
1. Install `@supabase/supabase-js`, `zod`, `express-rate-limit` inside `backend/package.json` and connect via `SUPABASE_SERVICE_ROLE_KEY` on the server.
2. Replace `utils/pricing.js` + `Order.js` + `db.js` with PostgreSQL queries & transactional checkout RPCs (`create_verified_order`, `finalize_verified_payment`), supporting all 3 brands and per-brand Razorpay credentials + Webhook endpoint.
3. Keep temporary **legacy `/api/orders/*` adapters** backing onto PostgreSQL so the existing TBH website and printer keep working seamlessly on cutover day.
4. Add Socket.IO `io.use()` handshake verification (`x-printer-api-key`) + per-outlet room routing (`outlet:{outletId}`).
5. Fix `emailService.js` HTML escaping, brand branding (`THE BIRYANI HERITAGE` / `BAWAAAL FOOD` / `CRAVE IT`), and accurate GST line display.
6. Upgrade `printer-app/`: add `x-printer-api-key` header to Axios polling + Socket.IO auth, fix `contextIsolation: true` & XSS in `renderer/app.js`, and format dynamic brand headers on ESC/POS receipts.

### Phase M3 — Historical TBH MongoDB -> PostgreSQL Backfill
1. Run an idempotent ETL export script reading all existing MongoDB `Order` and `Counter` documents:
   - Insert historical orders into PostgreSQL `orders` + `order_items` + `payment_transactions` (preserving `orderId` like `TBH-0042`, `order_token`, timestamps, and exact purchase prices; stripping/securing raw signatures).
   - Advance `brands.order_seq` for `'tbh'` to `MAX(counter.seq, max_migrated_seq)` so the very next PostgreSQL order continues smoothly (`TBH-0043`) without ID collisions!
2. Validate row counts & total sum parity between MongoDB and PostgreSQL before switching live traffic; keep MongoDB Atlas read-only for 14 days as rollback archive, then decommission.

### Phase M4 — Incremental Client Cutover
1. **Admin Dashboard PWA (`admin-dashboard/`)**: Connect to live Supabase Auth + Central Express API; upgrade the 9 `ModuleFoundationView` screens (`Menu`, `Categories`, `Inventory`, `Reorder`, `Payments`, `Customers`, `Analytics`, `Staff`, `Settings`) to interactive CRUD views.
2. **TBH Website (`biryani-heritage-takeaway-website/`)**: Switch `data.js` -> `/api/v1/brands/tbh/menu`, fix `MyOrders.jsx` port mismatch (`5001` -> env URL), wire `Contact.jsx`.
3. **Bawaal Food Website (`BawaalFood4/`)**: Switch `menu.ts` -> `/api/v1/brands/bawaal/menu`, replace WhatsApp-only checkout with Razorpay + COD server checkout (`/api/v1/orders`) while keeping optional WhatsApp support link.
4. **Crave It Website (`CraveIt/`)**: Complete brand re-skin (`bawaal foods` -> `Crave It`), replace `src/lib/api.ts` mock delays & OTP `1234` with Supabase OTP Auth + Express `/api/v1/*` + Razorpay.
5. **React Native Customer App (`src/`)**: Configure `EXPO_PUBLIC_SUPABASE_*` and `EXPO_PUBLIC_BACKEND_URL`, replace static `menuData.ts`/`brandMenus.ts` & local coupons with Express catalog/quote APIs, fix `checkout.tsx` `outletId: selectedAddr.id` bug, integrate native/WebView Razorpay payment flow, and sync server `8+1` loyalty ledger.

---

## 3. Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Order ID collision (`TBH-XXXX`) during cutover | Failed inserts on unique index | Import `Counter.seq` cleanly and use atomic PostgreSQL `UPDATE brands SET order_seq = order_seq + 1 RETURNING order_seq` inside order transaction. |
| Printer misses receipts if API key added before client update | Unprinted kitchen tickets | Deploy updated `printer-app` first (supports header on polling + auth on Socket), OR allow temporary grace period flag only on internal localhost while rolling out kitchen binary. |
| React Native offline/mock fallback masking backend failure | Users think fake `700ms` order is real | Disable simulated checkout fallback in production builds when `NODE_ENV=production` / live flavor. |
| Crave It brand rename delay | UI shows `"Bawaal Foods"` on `"Crave It"` domain | Block public `CraveIt/` deployment on M4 until stakeholders sign off copy/logo replacement. |
