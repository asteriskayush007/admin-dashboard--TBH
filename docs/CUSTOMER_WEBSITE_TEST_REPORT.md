# Phase 5 Customer Websites & Central Backend Test Report

**Date:** 2026-12-13  
**Scope:**
1. Central Express Backend (`biryani-heritage-takeaway-website/backend/`)
2. The Biryani Heritage Web (`biryani-heritage-takeaway-website/`)
3. The Bawaal Food Web (`BawaalFood4/`)
4. Crave It Web (`CraveIt/`)

---

## 1. TypeScript & Production Build Checks

All three customer websites passed strict TypeScript compilation and Vite production bundling cleanly with zero errors after all Phase 5 edits:

| Website | Command Executed | Result | Bundle Output |
| :--- | :--- | :--- | :--- |
| **TBH Website** | `cd biryani-heritage-takeaway-website && npx tsc --noEmit && npm run build` | **PASS** (Exit 0, `7.33s`) | `2173` modules, `dist/index.html` (`491.01 kB`) |
| **The Bawaal Food Website** | `cd BawaalFood4 && npm run build` (`tsc -b && vite build`) | **PASS** (Exit 0, `5.57s`) | `2012` modules, `dist/index.html` (`497.08 kB`) |
| **Crave It Website** | `cd CraveIt && npx tsc --noEmit && npm run build` | **PASS** (Exit 0, `6.14s`) | `2733` modules, `dist/index.html` (`639.78 kB`) |

*(Note: React Native mobile app under workspace root `src/` was NOT modified during Phase 5.)*

---

## 2. Backend Integration & Brand Isolation Test Results

**Command Executed:** `cd biryani-heritage-takeaway-website/backend && npm test`  
**Test Harness:** Node.js built-in test runner (`node --test tests/*.test.js`) against `InMemoryPlatformRepository` (emulating Supabase PostgreSQL schema, constraints, offers, Razorpay HMAC verification, Printer Queue, and RBAC) + mock Razorpay client + fake JWT verifier.

**Result:** **17 passed, 0 failed, 0 skipped across 3 suites (`1352.68 ms`)**:

- **Suite 1 — Phase 3 Centralized Multi-Brand Express Backend Suite (`9/9 PASS`):**
  - Legacy TBH order creation + server-side price override resistance (`44000` paise computed server-side).
  - Razorpay HMAC verification, one-time printer/email dispatch, duplicate callback idempotency.
  - Invalid signature rejection.
  - Raw-body Razorpay webhook verification and duplicate webhook deduplication.
  - Printer API key & outlet-room scoping.
  - Order ownership / `orderToken` authorization.
  - Brand & outlet RBAC isolation.
  - Global Offer eligibility (caps, exclusions, expiration).
  - MongoDB-to-PostgreSQL migration transformer.

- **Suite 2 — Phase 4 Admin Operations & RBAC Integration Suite (`5/5 PASS`):**
  - Category, Product, Variant, and Add-on CRUD + brand isolation.
  - Outlet-specific Sold Out toggling without affecting sibling outlets + availability history.
  - PII masking for Kitchen Staff vs. full details for Outlet Manager.
  - Independent Global Offer Manager CRUD, pause, and redemption analytics.
  - Payment overview (no secret leaks), sales reporting, staff CRUD, and outlet settings.

- **Suite 3 — Phase 5 Customer Websites Backend Integration & Brand Isolation (`3/3 PASS`):**
  1. **Origin-to-Brand Isolation (`FORBIDDEN_CROSS_BRAND_ORIGIN`):** Verified `https://tbh.test`, `https://bawaal.test`, and `https://craveit.test` each receive their own brand payment config (`rzp_test_tbh`, `rzp_test_bawaal`, `rzp_test_craveit`), while cross-brand API requests from another site's `Origin` are blocked with HTTP `403`.
  2. **TBH Pickup/Takeaway Checkout with Server Coupon & Verification:** Verified `POST /api/orders/create` and `POST /api/orders/verify` with `couponCode: 'TBH20'`, confirming `fulfillment_type: 'takeaway'`, `discount_paise: 8400`, `total_paise: 33600`, and automatic `offer_redemptions` row creation (which also identified and fixed a bug in `controllers/orderController.js` where `quote.appliedOffer` was referenced instead of `quote.appliedOfferId`).
  3. **Crave It Menu, Sold Out Enforcement, Customer Profile/Address CRUD & Cross-Brand Tampering Block:** Verified `GET /api/v1/brands/crave-it/menu` hydrates `images` and `addon_group_ids`, `PATCH /api/v1/customers/me` + `POST/DELETE /api/v1/customers/me/addresses` persist cleanly, Crave It COD order creation + `GET /api/v1/orders` return accurate totals, marking Crave It product Sold Out rejects quote with HTTP `409`, and submitting a Crave It product ID inside a `bawaal` quote returns HTTP `400`.

---

## 3. Verification Boundaries & Next-Phase Readiness

- **Simulated vs. Live External Dependencies:** Backend integration tests ran against `InMemoryPlatformRepository`, stubbed JWT verification, and mocked Razorpay order creation (`hmac-sha256` verification exercised the real cryptographic helper in `utils/crypto.js`). Live end-to-end execution against hosted Supabase Auth SMS OTP and live Razorpay Sandbox popups requires valid runtime environment secrets in `biryani-heritage-takeaway-website/backend/.env` and Vite `.env` files at deployment time.
- **Zero Secret Exposure Check:** `.env.example` files across all three websites contain public placeholders only (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BACKEND_URL`, `VITE_BRAND_SLUG`, `VITE_RAZORPAY_KEY_ID`). Service-role and Razorpay secret keys remain exclusively in backend environment config (`RAZORPAY_KEY_ID_TBH`, `RAZORPAY_KEY_ID_BAWAAL`, `RAZORPAY_KEY_ID_CRAVE_IT`, `SUPABASE_SERVICE_ROLE_KEY`).
