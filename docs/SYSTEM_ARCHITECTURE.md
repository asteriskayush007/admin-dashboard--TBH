# Phase 1 — Centralized Food Platform System Architecture

**Source of Truth:** Approved Phase 0 Master Technical Audit  
**Database Engine:** Supabase PostgreSQL (Single Primary Database)  
**Central Application & Real-Time Backend:** Evolved TBH Node.js / Express API Service (`biryani-heritage-takeaway-website/backend/`)  
**Clients Served:** TBH Website, The Bawaal Food Website (`BawaalFood4`), Crave It Website (after rebranding confirmation), Main React Native Mobile App, Admin Dashboard PWA, and Kitchen Electron Thermal Printer App (`printer-app/`).

---

## 1. High-Level Platform Architecture

```mermaid
flowchart TB
    subgraph Clients["Customer & Operations Clients"]
        RN["React Native Customer App\n(iOS / Android / Web)\nTBH • Bawaal • Crave It"]
        W_TBH["TBH Website\n(React + Vite)"]
        W_BWL["The Bawaal Food Website\n(React + Vite)"]
        W_CRV["Crave It Website\n(React + Vite — Rebrand Pending)"]
        ADM["Admin Dashboard PWA\n(admin-dashboard/)"]
        PRT["Electron Kitchen Printer App\n(USB ESC/POS Thermal)"]
    end

    subgraph Edge["Auth, Real-Time & Storage"]
        SB_AUTH["Supabase Auth\n(Customer Phone OTP & Admin Email/JWT)"]
        SB_STOR["Supabase Storage\n(Public menu-media / offer-banners buckets)"]
        SB_RT["Supabase Realtime\n(Admin dashboard live order alerts — selective)"]
    end

    subgraph CentralAPI["Central Backend Service (Evolved TBH Express Server)"]
        EXP["Node.js / Express API\n- Brand/Outlet Catalog & Serviceability\n- Authoritative Cart Quote & Offer Validation\n- 8+1 Loyalty Evaluation\n- Razorpay Order Creation, Verify & Webhooks\n- Order Lifecycle & Refunds\n- Admin CRUD & Print Re-trigger"]
        SIO["Socket.IO Server\n(Authenticated per-outlet rooms:\n'outlet:{outlet_id}')"]
        MAIL["Nodemailer SMTP Service\n(Brand-aware HTML receipts, escaped)"]
    end

    subgraph Data["Single Primary Data Store"]
        PG[("Supabase PostgreSQL\n- Relational Tables (Modules A-I)\n- RLS Policies & Audit Triggers\n- Transactional RPCs & Sequences")]
    end

    subgraph External["External Gateways"]
        RZP["Razorpay Payment Gateway\n(Per-brand key_id / key_secret)"]
        GPS["Device GPS / Map Geocoding"]
    end

    RN & W_TBH & W_BWL & W_CRV & ADM -->|"Login / Session JWT"| SB_AUTH
    RN & W_TBH & W_BWL & W_CRV -->|"Public Read CDN Images"| SB_STOR
    RN & W_TBH & W_BWL & W_CRV -->|"REST API + Bearer JWT"| EXP
    ADM -->|"Admin REST + JWT (Direct RLS reads + Express writes)"| EXP
    ADM -.->|"Selective Realtime Subscriptions"| SB_RT
    PRT <-->|"Socket.IO (x-printer-api-key auth) + REST Poll Fallback"| SIO
    SIO --> EXP
    EXP -->|"Service-Role Server Client / Transaction Pooler"| PG
    EXP -->|"HTTPS Payment Orders / Verify / Refunds"| RZP
    RZP -->|"Signed Webhook POST"| EXP
    EXP -->|"SMTP TLS"| MAIL
    SB_AUTH -.->|"auth.users FK"| PG
    SB_RT -.->|"WAL Changes (orders, availability)"| PG
    RN --> GPS
```

---

## 2. Core Architectural Responsibilities

### 2.1 Single Central Backend (`biryani-heritage-takeaway-website/backend/` Evolved)
Rather than splitting business logic across three separate website backends or stateless Edge Functions, the existing TBH Node.js/Express server becomes the **single authoritative API & kitchen dispatch hub**:
1. **Stateful Socket.IO Hub**: Maintains persistent, authenticated Socket.IO connections with kitchen Electron thermal printer clients (`printer-app/`), routing `'new-order'` events strictly to the target `outlet_id` room and labeling receipts by active brand (`THE BIRYANI HERITAGE`, `BAWAAAL FOOD`, `CRAVE IT`).
2. **Payment Gateway Orchestration**: Hosts Razorpay order creation, HMAC-SHA256 verification, async Razorpay webhook ingestion (solving browser-close payment loss), and refund initiation using per-brand gateway credentials stored securely server-side.
3. **Authoritative Pricing, Global Offers & Loyalty Engine**: Replaces all client-side price math, hardcoded menus (`utils/pricing.js`, `menuData.ts`, `brandMenus.ts`, `CraveIt/pricing.ts`), demo coupons, and local `8+1` counters with single PostgreSQL-backed calculation routines.
4. **Notification & Receipt Service**: Sends brand-themed, XSS-safe Nodemailer emails and records in-app notifications (`notifications` table) + future Expo push hooks.

### 2.2 Single Primary Database (Supabase PostgreSQL)
- **Replaces MongoDB completely**: Eliminates Mongoose `Order` and `Counter` collections; sequential human-readable order numbers (`TBH-0001`, `BWL-0001`, `CRV-0001`) are generated atomically via PostgreSQL per-brand sequences/counters inside transactional checkout RPCs.
- **No Second Independent Backend**: All five applications read/write the exact same PostgreSQL schema.
- **Supabase Auth**: Centralizes customer Phone OTP (`+91`) and Admin Operator Email/Password authentication (`auth.users`). Public customer reads or RLS-scoped admin dashboard queries share the same JWT identity tokens.
- **Supabase Storage**: Hosts canonical dish imagery, brand logos, and offer banners, replacing the fragile cross-site hotlinks (`netlify.app`, `vercel.app`, `images.pexels.com`, `mixkit.co`).
- **Supabase Realtime (Selective Only)**: Used strictly where push updates add genuine operational value without overloading connections:
  - Live `orders` status changes for active customer tracking (`tracking/[orderId]`) and Admin Orders queue updates.
  - Real-time `outlet_product_availability` (`Sold Out`) broadcasts so customer storefronts hide/disable sold-out items immediately without manual refresh.
  - *Note*: Thermal printers continue using Socket.IO + Express `/unprinted` polling for guaranteed kitchen hardware delivery semantics.

---

## 3. Shared Kitchen & Multi-Outlet Operating Model

The Phase 0 audit proved that **The Biryani Heritage** and **BAWAAAL FOOD (`BawaalFood4`)** currently operate from the **same physical Lucknow address** (`Power House Chauraha, opposite Shakuntalam Hotel, Sector G, LDA Colony, Lucknow 226012`) and phone (`+91 99191 21513`).

To model both shared virtual kitchens and separate future outlets cleanly without data leakage:
- Each brand (`tbh`, `bawaal`, `crave-it`) owns its own **`outlets`** records (`UNIQUE(id, brand_id)`).
- Even when TBH Outlet #1 and Bawaal Food Outlet #1 physically coexist at the LDA Colony kitchen, they exist as **distinct logical `outlets` rows** scoped to their respective `brand_id`, each having independent `outlet_operating_hours`, `outlet_service_areas`, `outlet_product_inventory`, and `outlet_product_availability`.
- Physical kitchen hardware (`printer-app/`) links via an **`outlet_printer_binding` / `printer_jobs`** outlet key (or multi-outlet subscription per physical station) so one thermal printer can receive jobs for both `TBH` and `Bawaal` outlets at LDA Colony while printing the exact ordering brand banner on top of each ticket.

---

## 4. Non-Negotiable Architecture Rules

1. **Zero MongoDB Dependencies in Final State**: MongoDB is retired once dual-write/historical import finishes.
2. **Integer Paise for Money Math**: Store all monetary values in **`BIGINT` paise (`1 INR = 100 paise`)** (or `NUMERIC(12,2)` for fractional inventory quantities/tax percentages) — zero IEEE-754 floating-point arithmetic anywhere in billing, tax, or discount calculations.
3. **UTC Storage, Outlet Local Display**: All PostgreSQL timestamps use `TIMESTAMPTZ` (UTC). Outlet operating hours (`open_time`, `close_time`) and offer day/time windows evaluate against `outlets.timezone` (default `'Asia/Kolkata'`).
4. **Never Trust Client Authority**: Express and PostgreSQL never trust client-submitted `price`, `discount`, `tax`, `delivery_fee`, `role`, `brand_id`, or `outlet_id` without JWT verification, DB lookup, and constraint enforcement.
