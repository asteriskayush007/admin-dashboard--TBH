# Backend Setup Guide — Common Multi-Brand Platform

**Brands Covered:** `TBH – The Biryani Heritage` (`tbh`), `The Bawaal Food` (`bawaal`), `Crave It` (`crave-it`)  
**Backend Directory:** `admin-dashboard/supabase/`

---

## 1. Prerequisites

- **PostgreSQL 16+** (verified locally against **PostgreSQL 18.6**)
- **Supabase CLI** (recommended for local Supabase stack & Edge Function deployment)
- **Zero Impact on Existing Customer App:** All Supabase config, migrations, Edge Functions, dev seeds, and tests live inside `admin-dashboard/supabase/` without modifying `package.json`, `src/`, or customer app builds.

---

## 2. Directory Layout

```text
admin-dashboard/supabase/
├── config.toml                       # Supabase project & auth configuration
├── migrations/                       # 8 version-controlled SQL migrations
│   ├── 202612120001_core_extensions_and_types.sql
│   ├── 202612120002_brands_outlets_rbac.sql
│   ├── 202612120003_catalog_inventory_availability.sql
│   ├── 202612120004_customers_orders_loyalty.sql
│   ├── 202612120005_payments_staff_notifications_audit.sql
│   ├── 202612120006_global_offers.sql
│   ├── 202612120007_rls_security_policies.sql
│   └── 202612120008_server_rpcs_and_triggers.sql
├── seed/
│   └── dev_seed.sql                  # Development-only synthetic fixtures
├── tests/
│   ├── 00_supabase_auth_shim.sql     # Local Postgres test shim (auth.uid/roles)
│   └── 01_isolation_and_rbac_tests.sql
└── functions/
    ├── _shared/cors.ts
    ├── admin-order-transition/index.ts
    ├── cart-quote/index.ts
    └── payment-webhook/index.ts
```

---

## 3. Local Development Setup (Supabase CLI)

Once Supabase CLI is installed (`brew install supabase/tap/supabase`), run from `admin-dashboard/`:

```bash
cd admin-dashboard
supabase start
supabase db reset
```

To apply the **development-only** synthetic seed fixtures:

```bash
psql "$SUPABASE_DB_URL" -f supabase/seed/dev_seed.sql
```

> **Warning:** Never execute `supabase/seed/dev_seed.sql` or `supabase/tests/*` against a staging or production database.

---

## 4. Server Environment Variables (Edge Functions)

Set secrets on Supabase Edge Functions (never in frontend `.env` files or `VITE_*` / `EXPO_PUBLIC_*` bundles):

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `PAYMENT_WEBHOOK_SECRET_TBH`
- `PAYMENT_WEBHOOK_SECRET_BAWAAL`
- `PAYMENT_WEBHOOK_SECRET_CRAVE_IT`

Example CLI command (run only after explicit environment setup):

```bash
supabase secrets set \
  PAYMENT_WEBHOOK_SECRET_TBH=... \
  PAYMENT_WEBHOOK_SECRET_BAWAAL=... \
  PAYMENT_WEBHOOK_SECRET_CRAVE_IT=...
```
