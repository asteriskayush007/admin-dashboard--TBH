# Migration & Deployment Guide

**Migrations Location:** `admin-dashboard/supabase/migrations/`

---

## 1. Versioned Migration Order

Apply migrations strictly in filename timestamp order:

1. `202612120001_core_extensions_and_types.sql` — Shared PostgreSQL enums and `set_updated_at()` trigger function.
2. `202612120002_brands_outlets_rbac.sql` — `brands`, `outlets`, `user_profiles`, `roles`, `permissions`, `role_permissions`, `user_assignments`, privilege-escalation trigger, and canonical role/permission seed.
3. `202612120003_catalog_inventory_availability.sql` — `categories`, `products`, `product_variants`, `addon_groups`, `addons`, `product_addon_groups`, `outlet_inventory_items`, `reorder_requests`, and outlet-isolated `outlet_product_availability`.
4. `202612120004_customers_orders_loyalty.sql` — `customers`, `customer_addresses`, `order_number_seq`, `orders`, `order_items`, `order_status_history`, and `loyalty_ledger`.
5. `202612120005_payments_staff_notifications_audit.sql` — `payment_configurations`, `payment_configuration_secrets`, `payment_transactions`, `refunds`, `staff_members`, `notifications`, and immutable `audit_logs`.
6. `202612120006_global_offers.sql` — `global_offers`, `offer_brand_targets`, `offer_outlet_targets`, `offer_product_targets`, `offer_redemptions`, and `orders.applied_offer_id` foreign key.
7. `202612120007_rls_security_policies.sql` — Authorization helper functions, `ENABLE ROW LEVEL SECURITY` on all tables, least-privilege RLS policies, and `REVOKE` statements on secrets/audit logs.
8. `202612120008_server_rpcs_and_triggers.sql` — Audit triggers, `transition_order_status`, `set_outlet_product_availability`, and `is_offer_eligible_for_context`.

---

## 2. Production Safety Rules

- **Never run `supabase/seed/dev_seed.sql` or `supabase/tests/*` in production.**
- **First Super Admin Bootstrap:** Initial `super_admin` assignment must be inserted via a secure `service_role` SQL migration or Supabase Dashboard SQL Editor session (`enforce_assignment_integrity` permits `service_role` / `postgres` bootstrap and blocks non-super-admin interactive escalation).
- **Non-Destructive Upgrades:** Always author additive migrations (`202612120009_*.sql`, etc.) rather than editing already-applied production migration files.
- **Website ZIP Gate:** Wait for Website Source ZIP audit and real outlet/catalog confirmation before seeding production `brands`, `outlets`, `categories`, and `products`.
