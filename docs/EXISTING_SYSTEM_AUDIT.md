# Existing System & Website Technical Audit

**Prepared by:** Senior Software Architect, Backend Architect & Database Analyst  
**Date:** 2026-12-12  
**Audit Scope:** Existing Brand Websites + Accessible Repository Workspace (`/Users/anshyadav/Desktop/TheBriyaniHeritageApp`)  
**Audit Status:** Partial Audit Complete — **Website Source ZIP Not Present in Workspace**

---

## 1. Existing Verified Functionality

### 1.1 Accessible Workspace Findings
Inspection of the workspace (`find . -maxdepth 3 -iname "*.zip"`, directory listings, and `git status`) confirms:
1. **Website Source ZIP Status:** No website `.zip` archive or website source code directory is present in `/Users/anshyadav/Desktop/TheBriyaniHeritageApp`.
2. **Accessible Codebases in Workspace:**
   - **Customer Mobile/Web App** (`src/`, `package.json`, `app.json`): Expo SDK `~58.0.23` / React Native `0.88.1` / Expo Router `~58.0.30` / Zustand `^5.0.16`.
   - **Admin Dashboard Frontend Prototype** (`admin-dashboard/`): React `^18.3.1` / TypeScript / Vite `^6.0.7` / Tailwind CSS / Zustand / TanStack Query (mock adapters only; zero backend).

### 1.2 Website References Verified Inside Customer App
The following external website hosts and static media URLs are explicitly referenced inside customer app source files (`src/constants/brandThemes.ts`, `src/data/menuData.ts`, `src/data/brandMenus.ts`, `src/data/banners.ts`, `src/data/categories.ts`, `src/app/about.tsx`, `src/app/profile.tsx`):

| Brand | Referenced Website URL | Hosting Signal | Observed Usage in Customer App |
| :--- | :--- | :--- | :--- |
| **TBH — The Biryani Heritage** | `https://clinquant-shortbread-e4c92f.netlify.app/` | Netlify | Linked externally via `Linking.openURL`; also used as static image origin (`/images/menu/*`, `/images/showcase/*`, `/images/hero-bg.jpg`, `/images/logo.png`). |
| **Crave It** | `https://venerable-kataifi-f7d90b.netlify.app/` | Netlify | Listed as `websiteUrl` and theme inspiration comment; dish photos currently point to `images.pexels.com`. |
| **The Bawaal Food (Bawaal Foods)** | `https://bawaal-food4.vercel.app/` | Vercel | Listed as `websiteUrl`, theme inspiration comment, and image host (`/images/food/originals/*`, `/images/food/dishes/*`). |

---

## 2. Missing Functionality & Pending Website Inspection

Because the website source ZIP has **not** been provided in the workspace, the following website and backend domains **cannot be verified** from source code and are explicitly marked **Pending Website Source ZIP**:

1. **Website Framework & Build Stack:** Unknown (whether Next.js, Vite React SPA, plain HTML/CSS/JS, WordPress, etc.).
2. **Website Backend & API Layer:** Unknown (whether serverless functions on Netlify/Vercel, external Node/Express/Django server, BaaS such as Supabase/Firebase, or purely static sites with WhatsApp/manual ordering).
3. **Database Technology & Schema:** Zero database schema files, SQL migrations, ORM models, or DB client SDKs exist in the workspace.
4. **Website Authentication & Authorization:** Unknown.
5. **Website Menu, Categories, Product & Variant Handling:** Unknown (whether DB-backed or hardcoded JSON/HTML on the Netlify/Vercel sites).
6. **Website Outlet & Location Handling:** Unknown.
7. **Website Cart, Checkout, Order Lifecycle & Statuses:** Unknown.
8. **Payment Gateway & Webhooks:** Unknown (no Razorpay, Stripe, PayU, or Cashfree keys/SDKs/webhooks found in the accessible repository).
9. **Website Offers, Sold-Out, Inventory, Customers, Reorder, Notifications & Admin:** Unknown.

### Current System Map (Verified vs. Pending)

```text
[Customer App (Expo/RN)] --(NO API CALLS; reads local TS arrays + AsyncStorage)--> [Local Device Only]
       |
       +--- External Web Links / Image URIs ---> [clinquant-shortbread-e4c92f.netlify.app (TBH)]
       |                                     ---> [venerable-kataifi-f7d90b.netlify.app (Crave It)]
       |                                     ---> [bawaal-food4.vercel.app (Bawaal Food)]
       |
[Website Source / Backend / DB / Payment Gateway] ===> [NOT IN WORKSPACE — PENDING ZIP AUDIT]
```

---

## 3. Proposed Improvements (Once Website ZIP Is Audited)

1. Audit the website ZIP immediately upon delivery using this exact 18-point checklist before writing any schema or Edge Functions.
2. Unify static image assets currently split across Netlify (`clinquant-shortbread-e4c92f.netlify.app`), Vercel (`bawaal-food4.vercel.app`), and Pexels into a single managed object storage CDN (e.g., Supabase Storage / S3 + CloudFront).
3. Consolidate all three brand websites and the mobile customer app onto one multi-tenant backend API and relational Postgres schema while allowing brand-specific storefronts and payment accounts.

---

## 4. Risks and Dependencies

- **Critical Blocker for Backend Cutover:** If any of the three live websites currently accepts real customer orders or stores production customer/order rows in an external database (e.g., Firebase, MongoDB, Supabase, Google Sheets, or WooCommerce), designing or running migrations without inspecting the website ZIP risks schema mismatch or live order loss.
- **Asset Coupling Risk:** Customer app dishes and banners currently hotlink directly to third-party demo URLs (`clinquant-shortbread-e4c92f.netlify.app`, `bawaal-food4.vercel.app`, `images.pexels.com`); removing or redeploying those sites without migrating images will break customer app visuals.
- **Channel Behavior Drift:** Customer app hardcodes 11 promo codes and an 8+1 loyalty counter locally; website parity cannot be verified without the website ZIP.

---

## 5. Questions Requiring Business Confirmation

1. Where is the website source ZIP (one repo covering all 3 brands or 3 separate website ZIPs for TBH, Crave It, and The Bawaal Food)?
2. Are any of the three live URLs (`clinquant-shortbread-e4c92f.netlify.app`, `venerable-kataifi-f7d90b.netlify.app`, `bawaal-food4.vercel.app`) currently taking real orders in production, or are they frontend showcases/prototypes?
3. What payment gateway (e.g., Razorpay, Cashfree, PayU, Stripe) and merchant accounts (single consolidated MID vs. 3 per-brand MIDs / sub-accounts) will be used in production?
4. How are customer orders currently fulfilled when placed via websites (WhatsApp redirect, email, POS webhook, or database)?
5. What are the actual physical/cloud-kitchen outlets for each of TBH, The Bawaal Food, and Crave It, and do multiple brands ever operate out of the same physical kitchen?
