# Row Level Security (RLS) & Authorization Model

**Migrations:** `202612120007_rls_security_policies.sql`, `202612120008_server_rpcs_and_triggers.sql`

---

## 1. Core Security Principles

1. **RLS Enabled Everywhere:** All 34 relational tables across all 27 modules have `ENABLE ROW LEVEL SECURITY`.
2. **Server-Side Authorization Only:** Frontend guards (`PermissionRoute`, `OutletContextGuard`) are UX helpers; real enforcement runs inside PostgreSQL RLS policies and `SECURITY DEFINER` RPCs using `auth.uid()`.
3. **Zero Client Secrets:**
   - `payment_configuration_secrets` has **zero permissive policies** for `anon` or `authenticated` and `REVOKE ALL ON public.payment_configuration_secrets FROM anon, authenticated`.
   - Payment webhooks (`supabase/functions/payment-webhook/index.ts`) read per-brand secrets exclusively from server environment / Vault (`PAYMENT_WEBHOOK_SECRET_*`).
4. **No Self-Privilege Escalation:**
   - `user_profiles` contains zero role or admin flags.
   - Only `super_admin` or `service_role` can insert/modify `user_assignments`.
   - Trigger `trg_enforce_assignment_integrity` blocks self-granting `super_admin` and validates that `outlet_manager` assignments always specify an `outlet_id` matching `brand_id`.
5. **Immutable Audit Trail:**
   - `audit_logs` revokes `INSERT`/`UPDATE`/`DELETE` from `anon`/`authenticated` and enforces an `UPDATE`/`DELETE` blocking trigger (`prevent_audit_log_mutation`) even against table owners.
   - Automatic audit triggers monitor `user_assignments`, `outlet_product_availability`, `payment_configurations`, and `global_offers`, plus explicit audit entries on `transition_order_status`.

---

## 2. Authorization Helper Functions (`SECURITY DEFINER`)

| Function | Behavior |
| :--- | :--- |
| `public.current_user_id()` | Returns `auth.uid()` |
| `public.current_customer_id()` | Resolves `customers.id` for `auth.uid()` |
| `public.is_super_admin()` | True only when `user_assignments` links `auth.uid()` to active `super_admin` role |
| `public.has_permission(p_permission)` | Checks `role_permissions` for active assignments |
| `public.can_access_brand(p_brand_id)` | True for `super_admin`, global-scope roles (`brand_id IS NULL`), or matching `brand_id` |
| `public.can_access_outlet(p_outlet_id)` | True for `super_admin`, global roles, matching `brand_id` (`outlet_id IS NULL`), or exact `outlet_id` |

---

## 3. Isolation Matrix

| Role | Brands / Outlets | Orders & Inventory | Sold Out Controls | Payment Configs | Global Offers |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `super_admin` | All brands & outlets | Read/Write all | Write all outlets | Read/Write public config (not secrets) | Full access |
| `brand_manager` | Assigned `brand_id` only | Read/Write all outlets in assigned brand | Write outlets in assigned brand | Read assigned brand config | Full access (`offers:manage`) |
| `outlet_manager` | Assigned `outlet_id` only | Read/Write assigned outlet only | Write assigned outlet only | Denied | Denied |
| `finance_analyst` | Read-only scope | Read-only analytics/payments | Read-only public state | Read-only safe metadata | Read-only active |
| `marketing_manager` | No outlet required | Denied | Read-only public state | Denied | Full access (`offers:manage`) |
| Customer (`authenticated`) | Public active catalog | Own `orders` & `customer_addresses` only | Read-only availability | Denied | Read-only active non-expired |
