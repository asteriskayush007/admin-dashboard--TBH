# Hosted Supabase Remote Migration Preflight Report

**Report Date:** 2026-12-13  
**Project Name:** The Biriyani Heritage (`fuoztaohourqtmpasida`)  
**Target Branch / Environment:** `main` (`PRODUCTION`) · Compute: `Nano` · Region: `Northeast Asia (Tokyo)`  
**Migrations Directory:** `admin-dashboard/supabase/migrations/` (`202612120001`–`202612130012`)  
**Preflight Verdict:** **BLOCKED FOR AUTOMATED CLI DRY-RUN (No Supabase CLI binary / link credentials in sandbox) & WARN (`No backups` on Nano Production)** — **DO NOT APPLY YET**

---

## 1. Preflight Checklist (`PASS` / `FAIL` / `BLOCKED` / `NOT TESTED`)

| Task | Check Scope | Status | Observed Evidence & Details |
| :--- | :--- | :--- | :--- |
| **1** | Confirm Docker was **not** installed or started | **PASS** | No Docker install or daemon startup was executed. |
| **2** | Production-safety audit of all 12 SQL migration files | **PASS** (with idempotency caveats) | Audited all 12 files (`202612120001`–`202612130012`): `0` destructive drops (`DROP TABLE`, `TRUNCATE`, `DROP COLUMN`, `DELETE FROM`), `0` transaction-unsafe DDL (`CONCURRENTLY`, `VACUUM`, `ALTER SYSTEM`, `ALTER TYPE ... ADD VALUE`), `0` missing `SET search_path` on `SECURITY DEFINER` functions, strict `REVOKE ALL` on `payment_configuration_secrets`, `payment_webhook_events`, and `finalize_verified_payment`. **Caveat:** `0001` & `0010` use bare `CREATE TYPE`, and `0002`–`0008` omit `IF NOT EXISTS` / `DROP ... IF EXISTS` on tables/indexes/triggers/policies — they rely on transactional single-shot execution via `supabase db push` on a clean schema. |
| **3** | Verify remote migration history using Supabase CLI | **BLOCKED** | `supabase` CLI is not installed locally (`supabase not found` across `PATH`, `/opt/homebrew/bin`, `/usr/local/bin`, `~/.local/bin`; `npx --no-install supabase` has no cache; `npx` network install fails `E403 Forbidden` in sandbox), `admin-dashboard/supabase/.temp/` does not exist (not linked), and no `SUPABASE_ACCESS_TOKEN` / `SUPABASE_DB_PASSWORD` is set. Dashboard reports *"No migrations"* ("Run your first migration"). |
| **4** | Verify existing remote schema & check for conflicts | **PASS** (public probe) / **BLOCKED** (full `pg_catalog`) | Read-only HTTP `GET` checks against `https://fuoztaohourqtmpasida.supabase.co`: `GET /auth/v1/health` returned `200 OK` (`GoTrue v2.199.0`), while **25/25** ecosystem `public` tables + **6/6** legacy names returned `HTTP 404 PGRST205` (`Could not find the table ... in the schema cache`). `GET /rest/v1/` OpenAPI schema requires a secret key (`401`). Non-`public` schemas, custom enums (`pg_type`), `storage.buckets`, and `auth.users` count require host SQL Editor read-only check or CLI DB connection. |
| **5** | Verify backup / recovery readiness | **FAIL** | Dashboard confirms **Compute: `Nano`** and **Backups: `No backups`**. Automated daily backups and Point-in-Time Recovery (PITR) are inactive on this `main` PRODUCTION project. |
| **6** | Overall migration deployment safety assessment | **CONDITIONAL PASS** | Safe to deploy once (1) pre-existing enums/custom schemas are confirmed absent via read-only inspection, (2) operator acknowledges `No backups` risk / takes pre-push snapshot, and (3) `supabase db push --dry-run` passes cleanly from host CLI. Note: `0001`–`0012` seed `roles`, `permissions`, `role_permissions`, and 4 `storage.buckets`, **not** `public.brands` or production `outlets` (`dev_seed.sql` is strictly for local dev). |
| **7** | Configure Supabase CLI for remote migration deployment without Docker | **BLOCKED** | Blocked in sandbox because `supabase` CLI binary is absent and `SUPABASE_ACCESS_TOKEN` / DB password are not present. `admin-dashboard/supabase/config.toml` already sets `project_id = "fuoztaohourqtmpasida"`. Host commands provided in Section 4. |
| **8** | Remote migration dry-run preview (`supabase db push --dry-run`) | **NOT TESTED** | Prepared command sequence (`0001`–`0012` ordered); live execution awaits `supabase` CLI + link auth on host terminal. |

---

## 2. Supabase CLI Operations: With Docker vs. Without Docker

| CLI Command | Requires Docker? | Why / Explanation |
| :--- | :--- | :--- |
| `supabase login` | **No** | Authenticates CLI against Supabase Management API using browser OAuth or `SUPABASE_ACCESS_TOKEN`. |
| `supabase link --project-ref fuoztaohourqtmpasida` | **No** | Links `admin-dashboard/supabase/` to the hosted project (`admin-dashboard/supabase/.temp/`) via Management API + DB password. |
| `supabase migration list` | **No** | Compares local `admin-dashboard/supabase/migrations/` timestamps against remote `supabase_migrations.schema_migrations` directly over remote Postgres connection. |
| `supabase db push --dry-run` | **No** | Connects directly to remote Postgres and previews exact pending migrations that would execute, making **zero** changes. |
| `supabase db push` *(requires explicit approval later)* | **No** | Applies pending local migrations directly inside transactions on remote Postgres (`supabase_migrations.schema_migrations` tracked automatically). |
| `supabase start` / `supabase db reset --local` | **Yes** | Runs full local Postgres/Auth/Storage/Studio Docker containers. |
| `supabase db diff` (without `--linked`) / shadow `db lint` | **Yes** | Spins up a temporary local shadow PostgreSQL container to replay & diff migrations. **Do not use** without Docker. |

---

## 3. Protection Boundaries & Unmodified Systems

- **No migrations executed:** Zero SQL files executed on hosted `fuoztaohourqtmpasida`.
- **No `supabase db reset` or table drops:** Zero destructive commands executed.
- **No SQL Editor bulk paste / `migration repair`:** No bypasses or false history entries made.
- **MongoDB & `.env` untouched:** Legacy `MONGODB_URI` data and all app `.env` files remain unmodified; no secrets printed.

---

## 4. Safe Host Terminal Sequence for Link & Dry-Run Preview (Docker-Free)

Run these commands on your macOS terminal outside the sandbox (replace nothing in `admin-dashboard/supabase/migrations/`):

```bash
# 1. Install Supabase CLI only (does NOT require or install Docker)
brew install supabase/tap/supabase
supabase --version

# 2. Authenticate CLI & link existing PRODUCTION project (prompts for your DB password securely)
cd admin-dashboard
supabase login
supabase link --project-ref fuoztaohourqtmpasida

# 3. Read-only check of remote vs local migration history (0 changes)
supabase migration list

# 4. Safe dry-run preview of all 12 migrations (0 SQL applied)
supabase db push --dry-run
```

> **Optional Read-Only Pre-Check in Supabase Dashboard SQL Editor (No Writes):**
> Confirm zero conflicting enums/tables/users exist before approving push:
> ```sql
> SELECT schemaname, tablename FROM pg_tables WHERE schemaname IN ('public', 'storage', 'supabase_migrations') ORDER BY 1, 2;
> SELECT typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'public' AND t.typtype = 'e';
> SELECT count(*) AS auth_users_count FROM auth.users;
> ```

---

## 5. Planned Dry-Run Order (`0001` → `0012`)

When `supabase db push --dry-run` runs on a clean remote `public` schema, these exact 12 versions are queued:
1. `202612120001_core_extensions_and_types.sql` (13 enum types + `set_updated_at()`)
2. `202612120002_brands_outlets_rbac.sql` (7 tables + RBAC base roles/permissions + `enforce_assignment_integrity()`)
3. `202612120003_catalog_inventory_availability.sql` (9 catalog, inventory, reorder & outlet availability tables)
4. `202612120004_customers_orders_loyalty.sql` (6 customer, address, order, loyalty tables)
5. `202612120005_payments_staff_notifications_audit.sql` (7 payment config/secret, refund, staff, notification & immutable audit tables)
6. `202612120006_global_offers.sql` (5 independent multi-brand offer & target/redemption tables)
7. `202612120007_rls_security_policies.sql` (RLS helpers + `ENABLE ROW LEVEL SECURITY` on 34 tables + 55 policies)
8. `202612120008_server_rpcs_and_triggers.sql` (audit triggers + `transition_order_status` + `set_outlet_product_availability` + `is_offer_eligible_for_context`)
9. `202612120009_checkout_offers_usage_payments.sql` (`calculate_offer_discount_paise`, `create_verified_order`, `finalize_verified_payment`)
10. `202612130010_phase2_ecosystem_extensions.sql` (`printer_job_status`, 8 extension tables, `sold_out_records` & `guard_customer_self_update` triggers)
11. `202612130011_phase2_rbac_and_rls_hardening.sql` (phase-2 roles + RLS on 8 new tables + tightened PII/printer policies)
12. `202612130012_supabase_storage_setup.sql` (4 Storage buckets + 4 `storage.objects` policies)

**Stopped cleanly at preflight.** Paste the `supabase migration list` + `supabase db push --dry-run` output (and confirm you accept the `Nano / No backups` status or upgrade/snapshot plan) when ready to grant explicit approval before pushing.
