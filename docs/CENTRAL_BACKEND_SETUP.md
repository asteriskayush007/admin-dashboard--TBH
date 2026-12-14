# Central Backend Setup (Phase 3)

**Service Location:** `/Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/backend/`  
**Primary Database:** Supabase PostgreSQL (connected via server-side `@supabase/supabase-js` service role client in `config/supabase.js`)  
**Supported Clients:** The Biryani Heritage (Web), The Bawaal Food (Web), Crave It (Web), React Native Customer App, Admin Dashboard PWA, and Electron Kitchen Printer App (`printer-app/`)

---

## 1. Architecture & Directory Organization

The legacy TBH Express server was refactored into an injectable, modular Node.js/Express application (`app.js` exports `createApp` while `server.js` mounts HTTP + Socket.IO listeners) without removing legacy Mongoose models or `config/db.js` (retained strictly for the MongoDB-to-Supabase migration script).

```text
biryani-heritage-takeaway-website/backend/
  app.js                             # Express factory createApp({ repository, verifyJwt, razorpayFactory, emailSender, getIo })
  server.js                          # HTTP + Socket.IO server entrypoint (no startup MongoDB blocking)
  config/
    db.js                            # Legacy Mongoose connector (used only by scripts/migrateMongoToSupabase.js)
    env.js                           # Server env parsing & per-brand Razorpay secret resolver
    supabase.js                      # Singleton server-only Supabase admin client + verifySupabaseJwt()
  controllers/
    orderController.js               # Legacy TBH /api/orders/* controller bridge backed by Supabase PostgreSQL
  routes/
    orderRoutes.js                   # Legacy /api/orders/* router with printer key auth & input validation
  middleware/
    auth.js                          # verifyPrinterApiKey, JWT resolution, RBAC permissions, brand/outlet scope checks
    brandContext.js                  # Brand/outlet resolution & outlet.brand_id === brand.id enforcement
    errorHandler.js                  # Consistent JSON error envelope & Zod error normalization
    rateLimit.js                     # Route-specific express-rate-limit buckets (disableable in test via DISABLE_RATE_LIMIT)
    validateOrder.js                 # Legacy validators + Zod v4 schemas (PG_UUID_REGEX for PostgreSQL UUIDs)
  repositories/
    supabaseRepository.js            # Data access layer over Supabase PostgreSQL tables & RPC/sequence helpers
  modules/
    auth/auth.routes.js              # /api/v1/auth (Supabase SMS OTP relay + authoritative /me RBAC inspection)
    brands/brands.routes.js          # /api/v1/brands (brand list, public payment config, hydrated menu)
    outlets/outlets.routes.js        # /api/v1/outlets (outlet directory & pincode serviceability)
    catalog/catalog.routes.js        # /api/v1/categories, /api/v1/products
    inventory/inventory.routes.js    # /api/v1/inventory (outlet-scoped availability & Sold Out toggles + audit log)
    offers/offers.routes.js          # /api/v1/offers (applicable storefront promos + independent admin Global Offers list)
    customers/customers.routes.js    # /api/v1/customers (customer profile & address CRUD)
    orders/
      orderService.js                # Authoritative quote, idempotent order creation, status state machine, print dispatch
      orders.routes.js               # /api/v1/cart/quote, /api/v1/orders
    payments/
      paymentService.js              # Constant-time Razorpay signature verification, raw-body webhooks, idempotency
      payments.routes.js             # /api/v1/payments
    printer/printer.routes.js        # /api/v1/printer (API-key & outlet-scoped printer jobs)
    notifications/notifications.routes.js # /api/v1/notifications
    admin/admin.routes.js            # /api/v1/admin (brand/outlet scoped orders, status transition, reprint, audit logs)
  services/
    razorpayService.js               # Brand-scoped Razorpay SDK factory
    socketService.js                 # Authenticated Socket.IO rooms (`outlet:<id>`, `printer:default`)
    emailService.js                  # HTML-escaped multi-brand Nodemailer order receipts
  utils/
    apiResponse.js                   # AppError, sendOk, sendError, asyncHandler
    crypto.js                        # Timing-safe HMAC helpers, escapeHtml, deterministicUuid
    pricing.js                       # Integer-paise catalog pricing, Global Offer eligibility & 8+1 loyalty reward
  scripts/
    migrateMongoToSupabase.js        # Idempotent MongoDB Order/Counter -> Supabase backfill (--dry-run default)
  tests/
    inMemoryRepository.js            # PostgreSQL-faithful in-memory repository for offline integration tests
    backend.test.js                  # Node test runner suite covering all core multi-brand & security invariants
```

---

## 2. Environment Variables (Placeholders Only)

Copy `biryani-heritage-takeaway-website/backend/.env.example` to `.env` for local execution. Never commit `.env` or copy secret keys into frontend bundles (`admin-dashboard`, React Native, or websites).

| Variable | Required | Scope | Purpose |
| :--- | :---: | :--- | :--- |
| `PORT` | No | Server | HTTP + Socket.IO listen port (default `5000`) |
| `SUPABASE_URL` | Yes | Server | Project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only | Privileged server database access (bypasses RLS strictly inside Express) |
| `SUPABASE_ANON_KEY` | No | Server | Optional anon key if needed by auxiliary helpers |
| `PRINTER_API_KEY` | Yes (prod) | Server + Electron | Shared secret checked via timing-safe comparison for printer HTTP & Socket.IO |
| `RAZORPAY_KEY_ID` / `_SECRET` / `_WEBHOOK_SECRET` | Yes (default) | Server (`KeyId` public via config) | Default Razorpay credentials |
| `RAZORPAY_KEY_ID_<BRAND>` / `_SECRET_<BRAND>` / `_WEBHOOK_SECRET_<BRAND>` | Optional | Server | Per-brand overrides where `<BRAND>` is uppercase slug (`TBH`, `BAWAAL`, `CRAVE_IT`) |
| `DEFAULT_TBH_OUTLET_CODE` | No | Server | Outlet code used by legacy `/api/orders/*` TBH bridge (default `TBH-LCKO-01`) |
| `FRONTEND_URL`, `BAWAAL_WEB_URL`, `CRAVEIT_WEB_URL`, `ADMIN_PWA_URL` | No | CORS allowlist | Allowed web origins alongside local dev defaults |
| `SMTP_EMAIL`, `SMTP_PASSWORD`, `SELLER_EMAIL` | No | Server | Receipt notifications via Gmail SMTP |
| `MONGODB_URI` | Migration only | Offline script | Read-only connection string used only by `scripts/migrateMongoToSupabase.js` |

---

## 3. Installation & Local Commands

Run from `biryani-heritage-takeaway-website/backend/`:

```bash
# 1. Install dependencies cleanly inside backend/
npm install

# 2. Run automated Phase 3 test suite (uses InMemoryPlatformRepository — offline safe)
npm test

# 3. Syntax check entrypoints
node --check app.js && node --check server.js && node --check scripts/migrateMongoToSupabase.js

# 4. Run development server (requires Supabase PostgreSQL migrations applied)
npm run dev

# 5. Run production server
npm start
```

---

## 4. Security & Isolation Guarantees

1. **Zero Client Price Trust:** `computeAuthoritativeQuote` inside `utils/pricing.js` looks up variant prices (`variants`), add-on prices (`addons`), outlet overrides (`availability`), GST (`brands.gst_rate_bps`), delivery fees (`outlets.base_delivery_fee_paise` / `free_delivery_above_paise`), offers, and `loyalty_ledger` rewards exclusively from PostgreSQL.
2. **Server-Side RBAC & Scoping:** `createAuthMiddleware` verifies Supabase JWTs via `getSupabaseAdmin().auth.getUser(token)`, loads `profiles`, `user_brand_outlet_assignments`, and `role_permissions` from PostgreSQL, and rejects cross-brand or cross-outlet requests with HTTP `403`.
3. **Timing-Safe Secrets & Redaction:** Payment signatures, webhook HMACs, and printer keys are validated with `crypto.timingSafeEqual` (`utils/crypto.js`). Customer lookups redact `order_token` and never return `razorpay_signature` or gateway secrets.
4. **Independent Global Offers:** `/api/v1/offers` does not depend on any active outlet workspace, requiring only `offers:manage` permission (`scope: 'none'`).
