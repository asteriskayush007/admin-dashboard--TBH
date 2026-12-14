# Production Migration Preflight Checklist (`0001`–`0013`)

**Project:** The Biriyani Heritage (`fuoztaohourqtmpasida`) · `main` (`PRODUCTION`) · PostgreSQL `17.12.0.002` (`ap-northeast-1`, `Nano`)  
**Policy:** **DO NOT PUSH OR RUN AGAINST PRODUCTION** until every blocking preflight box below is verified and explicitly approved.

---

## 1. Complete Migration Sequence & Dependency Order (`0001` → `0013`)

Verified across all `13` SQL files in `admin-dashboard/supabase/migrations/` (`0` missing FK targets, `0` duplicate tables, `0` destructive table/column drops, `0` `CONCURRENTLY`/non-transactional DDL):

| # | Migration File | Primary Responsibilities & Upstream Dependencies |
| :--- | :--- | :--- |
| **`0001`** | `202612120001_core_extensions_and_types.sql` | 13 domain enum types + `public.set_updated_at()` trigger function (no upstream deps). |
| **`0002`** | `202612120002_brands_outlets_rbac.sql` | `brands`, `outlets`, `user_profiles`, `roles`, `permissions`, `role_permissions`, `user_assignments` + RBAC permission matrix (`ON CONFLICT DO NOTHING`); depends on `0001`, `auth.users`. *(Does NOT insert `brands` rows.)* |
| **`0003`** | `202612120003_catalog_inventory_availability.sql` | `categories`, `products`, `product_variants`, `addon_groups`, `addons`, `product_addon_groups`, `outlet_inventory_items`, `reorder_requests`, `outlet_product_availability`; depends on `0002` via composite brand/outlet FKs. |
| **`0004`** | `202612120004_customers_orders_loyalty.sql` | `customers`, `customer_addresses`, `order_number_seq`, `orders`, `order_items`, `order_status_history`, `loyalty_ledger`; depends on `0002`–`0003`, `auth.users`. |
| **`0005`** | `202612120005_payments_staff_notifications_audit.sql` | `payment_configurations`, `payment_configuration_secrets`, `payment_transactions`, `refunds`, `staff_members`, `notifications`, `audit_logs` + immutable audit trigger; depends on `0002`, `0004`. |
| **`0006`** | `202612120006_global_offers.sql` | `global_offers`, `offer_brand_targets`, `offer_outlet_targets`, `offer_product_targets`, `offer_redemptions` + FK on `orders.applied_offer_id`; depends on `0002`–`0004`. |
| **`0007`** | `202612120007_rls_security_policies.sql` | 6 RLS helpers (`SET search_path = public, auth`), `ENABLE ROW LEVEL SECURITY` on 34 tables, 55 RLS policies, `REVOKE ALL` on `payment_configuration_secrets` & direct `audit_logs` writes; depends on `0002`–`0006`. |
| **`0008`** | `202612120008_server_rpcs_and_triggers.sql` | 4 audit triggers + `is_valid_order_transition`, `transition_order_status`, `set_outlet_product_availability`, initial `is_offer_eligible_for_context`; depends on `0002`–`0007`. |
| **`0009`** | `202612120009_checkout_offers_usage_payments.sql` | Usage limits on `global_offers`, `calculate_offer_discount_paise`, `create_verified_order`, `finalize_verified_payment`; depends on `0003`–`0008`. |
| **`0010`** | `202612130010_phase2_ecosystem_extensions.sql` | Additive brand/outlet/order columns (`order_prefix`, `order_token`, `fulfillment_type`), `printer_job_status` enum (guarded), 8 new tables (`outlet_operating_hours`, `outlet_service_areas`, `product_images`, `sold_out_records`, `customer_favorites`, `order_item_addons`, `payment_webhook_events`, `printer_jobs`), `log_sold_out_record`, `guard_customer_self_update`; depends on `0001`–`0006`. |
| **`0011`** | `202612130011_phase2_rbac_and_rls_hardening.sql` | Phase-2 roles/permissions, `enforce_assignment_integrity` (`SECURITY INVOKER`), `set_outlet_product_availability` (`availability:manage`), RLS on 8 new tables, PII hardening, **and fixed `public.customers.id` policy qualification**; depends on `0002`–`0010`. |
| **`0012`** | `202612130012_supabase_storage_setup.sql` | 4 Storage buckets (`brand-logos`, `product-images`, `offer-banners`, `receipt-archives`) + 4 `storage.objects` policies; guarded on `storage` schema + `can_access_brand`/`has_permission` (`0007`). |
| **`0013`** | `202612130013_security_rpc_lockdown.sql` | Forward-only RPC hardening (`create_verified_order`, `finalize_verified_payment`, `is_offer_eligible_for_context`, `calculate_offer_discount_paise`, `transition_order_status`, `set_outlet_product_availability`, triggers); depends on `0008`–`0011`. |

- **Existing Event Trigger Coexistence:** Production event trigger `ensure_rls` (`public.rls_auto_enable()` on `ddl_command_end`) coexists cleanly (`0` conflicting triggers/names; explicit `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` in `0007`/`0011` is idempotent).

---

## 2. `SECURITY DEFINER` Audit & Privilege Matrix (Post-`0013`)

Verified across all 13 files (`0001`–`0013`): all `14` active `SECURITY DEFINER` functions declare explicit `SET search_path`. Zero `SECURITY DEFINER` functions rely on `current_user` in authorization logic after `0013`.

| Function Name | Latest Definition | `SECURITY DEFINER` | `SET search_path` | Post-`0013 `EXECUTE` Grants / Revokes | Justification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `create_verified_order` | `0013` | Yes | `public, auth` | **Revoked:** `PUBLIC, anon, authenticated` · **Granted:** `service_role` | Server-authoritative checkout; never callable directly by clients |
| `finalize_verified_payment` | `0013` | Yes | `public, auth` | **Revoked:** `PUBLIC, anon, authenticated` · **Granted:** `service_role` | Verified payment/webhook settlement & replay protection |
| `is_offer_eligible_for_context` | `0009` / `0013` | Yes | `public` | **Revoked:** `PUBLIC, anon, authenticated` · **Granted:** `service_role` | Blocks client probing of private offers & customer quotas |
| `calculate_offer_discount_paise` | `0009` / `0013` | Yes | `public` | **Revoked:** `PUBLIC, anon, authenticated` · **Granted:** `service_role` | Blocks probing draft/archived offer discounts |
| `transition_order_status` | `0013` | Yes | `public, auth` | **Revoked:** `PUBLIC, anon` · **Granted:** `authenticated, service_role` | Validates `orders:manage` + `can_access_outlet` or `service_role` |
| `set_outlet_product_availability` | `0011` / `0013` | Yes | `public, auth` | **Revoked:** `PUBLIC, anon` · **Granted:** `authenticated, service_role` | Enforces `availability:manage`/`menu:manage` + outlet scope |
| `write_audit_log_entry` | `0008` / `0013` | Yes (Trigger) | `public, auth` | **Revoked:** `PUBLIC, anon, authenticated` | Internal trigger only; non-RPC |
| `log_sold_out_record` | `0010` / `0013` | Yes (Trigger) | `public, auth` | **Revoked:** `PUBLIC, anon, authenticated` | Internal trigger only; non-RPC |
| `current_user_id`, `current_customer_id`, `is_super_admin`, `has_permission`, `can_access_brand`, `can_access_outlet` | `0007` | Yes | `public, auth` | Default `PUBLIC` (`anon, authenticated, service_role`) | Required during RLS policy evaluation (`anon`/`authenticated` `SELECT` policies) |
| `enforce_assignment_integrity` (`0011`), `guard_customer_self_update` (`0010`) | `0011`, `0010` | **No** (`SECURITY INVOKER`) | Yes | Trigger functions (`guard_customer_self_update` explicitly revoked `0013`) | Caller identity preserved cleanly in triggers |

---

## 3. Native PostgreSQL Backup & Restore Procedure (No Docker)

Verified host PostgreSQL binaries:
- `/Library/PostgreSQL/18/bin/pg_dump --version` → `pg_dump (PostgreSQL) 18.6`
- `/Library/PostgreSQL/18/bin/pg_restore --version` → `pg_restore (PostgreSQL) 18.6`
- `/Library/PostgreSQL/18/bin/psql --version` → `psql (PostgreSQL) 18.6`

> [!WARNING]
> Supabase project `fuoztaohourqtmpasida` runs PostgreSQL `17.12.0.002` on `Nano` with `backups: []` and `pitr_enabled: false`. Always capture a **Session Pooler / Direct DB (`:5432`)** `pg_dump` snapshot before pushing migrations (never use Transaction Pooler `:6543` for `pg_dump`). Use plain SQL (`--format=plain`) when targeting PostgreSQL 17 restoration compatibility with `pg_dump 18.6`.

### Step A — Create Logical Pre-Migration Backup (Read-Only)
Store backups strictly outside Git (e.g. inside `admin-dashboard/supabase/.backups/` or `/tmp/`, never commit). Pass the **Session Pooler / Direct Postgres URL** from Supabase Dashboard → **Connect → Session pooler**:

```bash
mkdir -p ~/foodops_db_backups

# 1. Plain SQL backup covering application schemas + Supabase migration history (portable PG18->PG17)
/Library/PostgreSQL/18/bin/pg_dump \
  --dbname="<SUPABASE_SESSION_POOLER_OR_DIRECT_URI>" \
  --format=plain \
  --no-owner \
  --no-privileges \
  --schema=public \
  --schema=supabase_migrations \
  --file ~/foodops_db_backups/fuoztaohourqtmpasida_pre_init.sql

# 2. Optional Custom Format archive for pg_restore --list inspection
/Library/PostgreSQL/18/bin/pg_dump \
  --dbname="<SUPABASE_SESSION_POOLER_OR_DIRECT_URI>" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --schema=public \
  --schema=supabase_migrations \
  --file ~/foodops_db_backups/fuoztaohourqtmpasida_pre_init.dump
```

### Step B — Verify Backup Integrity & Restorability
```bash
# Inspect custom archive table of contents (read-only verification)
/Library/PostgreSQL/18/bin/pg_restore --list ~/foodops_db_backups/fuoztaohourqtmpasida_pre_init.dump | head -n 40

# Test restore ONLY into a disposable local PostgreSQL 17/18 test database (NEVER production!)
/Library/PostgreSQL/18/bin/psql --dbname="<LOCAL_DISPOSABLE_TEST_DB_URI>" --set ON_ERROR_STOP=1 \
  --file ~/foodops_db_backups/fuoztaohourqtmpasida_pre_init.sql
```

### Step C — Explicitly Excluded Supabase-Managed State (Not in `pg_dump`)
A `pg_dump` of `public` + `supabase_migrations` does **NOT** back up:
1. **`auth.users` / `auth.identities` / Auth Provider Settings:** OAuth providers, Phone OTP SMS provider credentials, SMTP config, JWT expiry/secret settings. *(Export `--schema=auth --data-only` separately if migrating Auth records, or manage via Supabase Dashboard.)*
2. **`storage.objects` Binary Files:** File blobs inside `brand-logos`, `product-images`, `offer-banners`, `receipt-archives` live in S3-backed Storage, not inside Postgres rows.
3. **Control-Plane Secrets & Edge Config:** Project `service_role` / `anon` keys, Vault root keys, Edge Function secrets, compute/branch settings, and custom domain DNS.
4. **Legacy Production MongoDB Data:** Resides separately in MongoDB (`MONGODB_URI`), untouched by Supabase dumps/migrations.

---

## 4. Required Express Backend Environment Variables (`biryani-heritage-takeaway-website/backend/.env`)

Verified directly against [env.js](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/backend/config/env.js) & [supabase.js](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/biryani-heritage-takeaway-website/backend/config/supabase.js). **Never commit or print actual secret values:**

| Variable Name | Required? | Purpose | Where to Obtain |
| :--- | :--- | :--- | :--- |
| `PORT` | Yes | Local server port (`5001` to avoid macOS `:5000`) | Set locally (`5001`) |
| `SUPABASE_URL` | Yes | Project HTTPS endpoint (`https://fuoztaohourqtmpasida.supabase.co`) | Supabase Dashboard → Project Settings → Data API |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes (Currently Empty)** | Server-only admin/bypass-RLS key (`getSupabaseAdmin()`) | Supabase Dashboard → Project Settings → API Keys (`service_role` / secret key) |
| `SUPABASE_ANON_KEY` | Recommended | Public anon/publishable key (if auth client flows require it) | Supabase Dashboard → Project Settings → API Keys |
| `FRONTEND_URL` | Yes | TBH Web origin (`http://localhost:5173`) | Local / staging origin URL |
| `BAWAAL_WEB_URL` | Yes | Bawaal Web origin (`http://localhost:5174`) + brand isolation map | Local / staging origin URL |
| `CRAVEIT_WEB_URL` | Yes | Crave It Web origin (`http://localhost:5176`) + brand isolation map | Local / staging origin URL |
| `ADMIN_PWA_URL` | Yes | Admin PWA CORS origin (`http://localhost:4173`) | Local / staging origin URL |
| `RAZORPAY_KEY_ID` (+ `_TBH`, `_BAWAAL`, `_CRAVE_IT`) | Yes (`rzp_test_*` for demo) | Publishable Razorpay Key ID per brand | Razorpay Dashboard → Account & Settings → API Keys (Test Mode) |
| `RAZORPAY_KEY_SECRET` (+ `_TBH`, `_BAWAAL`, `_CRAVE_IT`) | Yes | Server-only Razorpay HMAC secret | Razorpay Dashboard → API Keys (Test Mode, keep server-only) |
| `RAZORPAY_WEBHOOK_SECRET` (+ `_TBH`, `_BAWAAL`, `_CRAVE_IT`) | Required for webhook | Raw-body HMAC-SHA256 webhook signature secret | Razorpay Dashboard → Webhooks |
| `PRINTER_API_KEY` | Yes (for printer) | Shared secret matched against `printer-app/.env` | Generated server secret (must match `printer-app/.env`) |
| `SMTP_EMAIL`, `SMTP_PASSWORD`, `SELLER_EMAIL` | Optional | Order confirmation email dispatch | Mail provider app password |
| `DEFAULT_TBH_OUTLET_CODE` | Optional (`TBH-LCKO-01`) | Fallback TBH legacy outlet lookup code | Verified outlet `code` from `public.outlets` |
| `MONGODB_URI` | Preserved | Existing TBH MongoDB read-only reference during migration window | Existing MongoDB Atlas connection string |

---

## 5. Production Preflight Execution Gate Checklist

- [x] `supabase migration list --remote` confirms remote history is blank (`0/13`).
- [x] `supabase db push --dry-run --remote` verified pending queue cleanly.
- [x] Migration `0011` `public.customers.id` scoping bug fixed locally.
- [x] Migration `0013` `SECURITY DEFINER` privilege lockdown & `03_rpc_privilege_remediation_tests.sql` prepared locally.
- [x] Production brand-only seed prepared in [prod_brands_seed.sql](file:///Users/anshyadav/Desktop/TheBriyaniHeritageApp/admin-dashboard/supabase/seed/prod_brands_seed.sql) (`tbh`, `bawaal`, `crave-it` only — zero invented outlets/users/secrets).
- [x] All client apps aligned cleanly to port `5001` (`http://localhost:5001`).
- [ ] Capture pre-push logical backup via `pg_dump` (Section 3 above).
- [ ] Run read-only SQL check in Supabase Dashboard SQL Editor confirming zero conflicting enums/tables in `public`.
- [ ] **Explicit stakeholder sign-off** before running `supabase db push` (`0001`–`0013`) + `prod_brands_seed.sql`.
- [ ] Populate `SUPABASE_SERVICE_ROLE_KEY`, per-brand test Razorpay secrets, and real verified outlet rows before live DB management demo.
