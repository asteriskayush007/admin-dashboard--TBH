# Phase 9 — Live Staging Business Workflow & Test-Mode Checkout Report

**Verification Date:** 2026-12-13  
**Scope:** End-to-end 15-step workflow across Customer Web/App, Central Express Backend, Hosted Supabase PostgreSQL, Razorpay Test Mode, Admin Dashboard PWA, and Electron Thermal Printer (`printer-app`)  
**Overall Verdict:** **BLOCKED — Live Staging Infrastructure, Credentials & Deployed Client URLs Missing**

---

## 1. Customer Client & Brand Identity Staging Check (Phase 9 Step 5)

| Application | Brand Slug Verified in Source | Configured Env Targets (`.env`) | Live Deployed Staging URL Check | Status |
| :--- | :--- | :--- | :--- | :--- |
| **TBH Website** (`biryani-heritage-takeaway-website/`) | `tbh` (`tbhApi.ts`) | `VITE_BACKEND_URL=http://localhost:5001`, `VITE_RAZORPAY_KEY_ID` (`rzp_test_` prefix), `VITE_SUPABASE_URL=fuoztaohourqtmpasida.supabase.co` | No remote staging URL deployed | **BLOCKED** |
| **The Bawaal Food Website** (`BawaalFood4/`) | `bawaal` (`bawaalApi.ts`) | `VITE_BACKEND_URL=http://localhost:5000`, `VITE_SUPABASE_URL=fuoztaohourqtmpasida.supabase.co` (`VITE_RAZORPAY_KEY_ID` absent from `.env`) | Port `5000` mismatch vs `backend/.env` `5001`; no staging URL | **BLOCKED** |
| **Crave It Website** (`CraveIt/`) | `crave-it` (`CraveIt/src/lib/api.ts`) | `VITE_BACKEND_URL=http://localhost:5000`, `VITE_SUPABASE_URL=fuoztaohourqtmpasida.supabase.co` (`VITE_RAZORPAY_KEY_ID` absent from `.env`) | Port `5000` mismatch vs `backend/.env` `5001`; no staging URL | **BLOCKED** |
| **React Native App** (`src/`) | Multi-brand selector (`tbh` / `bawaal` / `crave-it`) | `EXPO_PUBLIC_BACKEND_URL=http://localhost:5000`, `EXPO_PUBLIC_SUPABASE_URL=fuoztaohourqtmpasida.supabase.co` | Port `5000` mismatch vs `backend/.env` `5001`; no staging URL | **BLOCKED** |
| **Admin Dashboard PWA** (`admin-dashboard/`) | Multi-brand + independent Global Offers | `VITE_CENTRAL_API_URL=http://localhost:5000`, `VITE_SUPABASE_URL=fuoztaohourqtmpasida.supabase.co` | Port `5000` mismatch vs `backend/.env` `5001`; no staging URL | **BLOCKED** |

---

## 2. 15-Step Live Business Workflow Verification (Phase 9 Step 6)

No order was marked paid manually, and no real customer payment was attempted.

| Step | Workflow Action | Live Hosted Staging Status | Exact Blocker / Evidence |
| :--- | :--- | :--- | :--- |
| **1** | Customer Authentication (Supabase Phone OTP / Login) | **BLOCKED** | `backend/.env` lacks `SUPABASE_SERVICE_ROLE_KEY`; Supabase Auth SMS provider not verified on confirmed staging project |
| **2** | Brand Menu & Product Loading | **BLOCKED** | Real `SupabaseRepository` returned HTTP `500` (`Supabase server configuration missing`) due to empty service-role key |
| **3** | Product Customization (Variants & Add-ons) | **BLOCKED** | Depends on Step 2 live PostgreSQL menu hydration |
| **4** | Server-Side Cart Quote (`POST /api/v1/cart/quote`) | **BLOCKED** | Depends on Step 2 & hosted DB RPC/catalog |
| **5** | Global Offer Eligibility & Discount Cap | **BLOCKED** | Depends on hosted `global_offers` & `offer_redemptions` data |
| **6** | Verified Order Creation (`POST /api/v1/orders`) | **BLOCKED** | Requires confirmed staging DB, customer JWT, and pushed migrations (`0008`/`0009`) |
| **7** | Razorpay Test Checkout Popup / Mobile Bridge | **BLOCKED** | Requires live test-mode Razorpay API order creation + `RAZORPAY_KEY_*` for all 3 brands (`backend/.env` only has base `rzp_test_` fallback, none in `BawaalFood4/.env` or `CraveIt/.env`) |
| **8** | Server-Side Payment Verification (`POST /api/v1/payments/razorpay/verify`) | **BLOCKED** | Depends on Steps 6–7 (`payments.routes.js` enforces customer ownership or `orderToken` match) |
| **9** | Raw-Body Webhook Processing (`POST /api/v1/payments/razorpay/webhook/:brandSlug?`) | **BLOCKED** | `RAZORPAY_WEBHOOK_SECRET*` absent from `backend/.env`; no public HTTPS webhook URL deployed |
| **10** | Admin Order Visibility (`Admin Dashboard PWA`) | **BLOCKED** | Depends on Step 6/8 + staging Admin Auth account |
| **11** | Outlet-Scoped `printer_jobs` Creation | **BLOCKED** | Depends on Step 8 (`finalize_verified_payment`) |
| **12** | Electron Printer Retrieval (`GET /api/v1/printer/unprinted`) | **BLOCKED** | `biryani-heritage-takeaway-website/printer-app/.env` lacks `PRINTER_API_KEY` & `PRINTER_OUTLET_IDS` and targets `:5000` |
| **13** | Order Status Transition (`preparing -> ready -> ... -> delivered`) | **BLOCKED** | Depends on Steps 10–11 |
| **14** | Customer Live Order Tracking | **BLOCKED** | Depends on Step 13 + hosted Supabase Realtime/API |
| **15** | Customer Order History & Reorder | **BLOCKED** | Depends on Step 14 |

> **Simulated Automated Coverage Note:** All 15 steps have passing **in-memory/mocked** test coverage in `biryani-heritage-takeaway-website/backend/tests/phase8_e2e_security.test.js` (`npm test`: `23/23` passed in `2098.17 ms`), which does **not** count toward Phase 9 hosted staging sign-off.
