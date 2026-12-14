# Phase 2 — Supabase Authentication & Session Architecture

---

## 1. Dual Authentication Journeys

All five apps authenticate against the single Supabase Auth identity provider (`auth.users` on `fuoztaohourqtmpasida.supabase.co`):

| Actor | Login Flow | Persistence & Security Model | Code Reference |
| :--- | :--- | :--- | :--- |
| **Customer** (React Native App + Future Unified Websites) | **Phone OTP (`+91`)** via `/auth/v1/otp` -> `/auth/v1/verify` (`type: 'sms'`) | JWT `access_token` stored in `AsyncStorage` (`Platform.OS !== 'web'`) or `localStorage` (`tbh-customer-auth-v1`); resolves customer row via RLS (`customers?auth_user_id=eq.<uid>`). **Zero hardcoded OTPs** when connected (replaces `CraveIt` demo OTP `1234`). | `src/store/customerAuthStore.ts`, `src/services/backendApi.ts` |
| **Admin Operator** (`Super Admin`, `Brand Admin`, `Outlet Manager`, `Kitchen Staff`, `Offer Manager`) | **Email + Password** via `/auth/v1/token?grant_type=password`, password recovery `/auth/v1/recover`, logout `/auth/v1/logout` | Session metadata & short-lived access token stored cleanly (`sessionStorage` by default, `localStorage` when "Remember Session" checked); **passwords are never persisted**; activates automatically whenever `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` are configured in `.env`. | `admin-dashboard/src/services/auth/supabaseAuthAdapter.ts`, `admin-dashboard/src/services/auth/index.ts` |

---

## 2. Authoritative Server RBAC & Anti-Escalation Rules

1. **Zero Role Claims Trusted from Client**:
   - Even if a frontend client modifies Redux/Zustand memory or passes custom `role` / `brand_id` in requests, `SupabaseAuthAdapter` queries PostgreSQL (`user_profiles`, `user_assignments`, `roles`) under RLS and PostgreSQL RLS functions (`is_super_admin()`, `has_permission()`, `can_access_brand()`, `can_access_outlet()`) re-evaluate privileges inside every SQL statement.
2. **Database-Enforced Anti-Self-Promotion Triggers**:
   - `trg_enforce_assignment_integrity` (`BEFORE INSERT OR UPDATE ON public.user_assignments`) verifies:
     - Caller already holds active `super_admin` (or executes via server `service_role`).
     - Rejects `outlet_manager` / `kitchen_staff` assignments missing `outlet_id` and `brand_admin` / `brand_manager` assignments missing `brand_id`.
     - Rejects self-granting `super_admin`.
   - `trg_guard_customer_self_update` (`BEFORE UPDATE ON public.customers`) executes as `SECURITY INVOKER` so calling `current_user` is checked accurately and customers cannot flip `is_active`.
3. **Auth Settings (`supabase/config.toml`)**:
   - `enable_anonymous_sign_ins = false`
   - `minimum_password_length = 8`
   - `jwt_expiry = 3600` (1 hour)
   - Approved redirect origins: `4173`, `5173`, `5174`, `5175`, `8081`.
