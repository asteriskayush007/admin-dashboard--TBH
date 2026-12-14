# Phase 8 Multi-Brand Ecosystem Deployment Guide

> [!IMPORTANT]
> **Production deployment must NOT be executed without explicit stakeholder approval and completion of [PRODUCTION_READINESS_CHECKLIST.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/PRODUCTION_READINESS_CHECKLIST.md).**

---

## 1. Deployment Architecture Overview

- **Database, Auth, Storage, Realtime:** Hosted **Supabase** project (`PostgreSQL` + Supavisor connection pooling + Auth + Storage + Realtime).
- **Central Express Backend (`biryani-heritage-takeaway-website/backend/`):** Single stateless Node.js `>=18` server (+ Socket.IO server for authenticated outlet thermal printers).
- **Admin Dashboard PWA (`admin-dashboard/`):** Static Vite PWA bundle hosted on Vercel / Netlify / Cloudflare Pages.
- **Customer Websites (`biryani-heritage-takeaway-website/`, `BawaalFood4/`, `CraveIt/`):** 3 independent Vite static web apps hosted on separate HTTPS domains/origins.
- **Mobile App (`src/`):** Expo Router React Native app built via EAS Build (`bunx eas-cli build` or `npx eas-cli@latest build`) for Android (`.aab`/`.apk`) and iOS (`.ipa`).

---

## 2. Step-by-Step Staging & Production Deployment Sequence

### Step 1: Supabase Database & Storage Setup
1. Apply SQL migrations `admin-dashboard/supabase/migrations/202612120001_*.sql` through `202612130012_*.sql` in chronological filename order.
2. Seed the three canonical brands (`tbh`, `bawaal`, `crave-it`), verified outlets, initial menu catalog, `brand_payment_settings` (`public_key_id` only), and initial `user_assignments` for `super_admin` / brand admins.
3. Enable Phone OTP SMS provider inside **Supabase Dashboard → Authentication → Providers → Phone**.
4. Confirm Supabase Storage buckets (`brands`, `products`, `offers`) created by migration `202612130012` match desired public read / authenticated operator write policies.

### Step 2: Central Express Backend (`biryani-heritage-takeaway-website/backend/`)
1. Configure server-only environment variables in host secret manager:
   - `NODE_ENV=production`, `PORT=5000`
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `FRONTEND_URL`, `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `ADMIN_PWA_URL`
   - `RAZORPAY_KEY_ID_TBH`, `RAZORPAY_KEY_SECRET_TBH`, `RAZORPAY_WEBHOOK_SECRET_TBH`
   - `RAZORPAY_KEY_ID_BAWAAL`, `RAZORPAY_KEY_SECRET_BAWAAL`, `RAZORPAY_WEBHOOK_SECRET_BAWAAL`
   - `RAZORPAY_KEY_ID_CRAVE_IT`, `RAZORPAY_KEY_SECRET_CRAVE_IT`, `RAZORPAY_WEBHOOK_SECRET_CRAVE_IT`
   - `PRINTER_API_KEY`, `SMTP_EMAIL`, `SMTP_PASSWORD`, `SELLER_EMAIL`, `DEFAULT_TBH_OUTLET_CODE=TBH-LCKO-01`
   - `MONGODB_URI` (read-only export source during Phase 7 cutover window)
2. Start server with `npm start` (verify `/api/v1/health` returns `supabaseConfigured: true`).
3. Register Razorpay webhooks pointing to `https://<api-domain>/api/v1/payments/razorpay/webhook/<brandSlug>`.

### Step 3: Deploy Web Apps & Admin PWA (Public Keys Only)
Ensure NO `SUPABASE_SERVICE_ROLE_KEY`, Razorpay secret, or printer key is placed in any frontend environment:
- **Admin Dashboard (`admin-dashboard/`):** Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BACKEND_URL` -> build (`npm run build`) -> deploy `dist/`.
- **TBH Web (`biryani-heritage-takeaway-website/`):** Set `VITE_BRAND_SLUG=tbh`, `VITE_BACKEND_URL`, `VITE_RAZORPAY_KEY_ID`, `VITE_SUPABASE_*` -> `npm run build` -> deploy `dist/`.
- **Bawaal Food Web (`BawaalFood4/`):** Set `VITE_BRAND_SLUG=bawaal`, `VITE_BACKEND_URL`, `VITE_RAZORPAY_KEY_ID`, `VITE_SUPABASE_*` -> `npm run build` -> deploy `dist/`.
- **Crave It Web (`CraveIt/`):** Set `VITE_BRAND_SLUG=crave-it`, `VITE_BACKEND_URL`, `VITE_RAZORPAY_KEY_ID`, `VITE_SUPABASE_*` -> `npm run build` -> deploy `dist/`.

### Step 4: Mobile App Release (`src/`)
1. Set `EXPO_PUBLIC_BACKEND_URL=https://<api-domain>`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_RAZORPAY_KEY_ID` in EAS environment secrets.
2. Run Android build first, then iOS build:
   - `npx eas-cli@latest build --platform android --profile production`
   - `npx eas-cli@latest build --platform ios --profile production`

### Step 5: Execute Controlled Data Migration Cutover
Follow [CUTOVER_RUNBOOK.md](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/docs/CUTOVER_RUNBOOK.md) strictly after maintenance window approval.
