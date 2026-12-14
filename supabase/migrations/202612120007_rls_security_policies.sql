-- Migration 0007: Server-Side Authorization Helpers & Row Level Security (RLS) Policies

-- Helper: current authenticated auth.users UUID
CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT auth.uid();
$$;

-- Helper: returns customer.id if current auth user is a customer
CREATE OR REPLACE FUNCTION public.current_customer_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT id FROM public.customers WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

-- Helper: checks if current user holds an active super_admin assignment
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_assignments ua
    JOIN public.roles r ON r.id = ua.role_id
    WHERE ua.user_id = auth.uid()
      AND ua.is_active = true
      AND r.code = 'super_admin'
  );
$$;

-- Helper: global permission check (e.g. 'offers:manage', 'auth:manage')
CREATE OR REPLACE FUNCTION public.has_permission(p_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_assignments ua
    JOIN public.role_permissions rp ON rp.role_id = ua.role_id
    WHERE ua.user_id = auth.uid()
      AND ua.is_active = true
      AND rp.permission_code = p_permission
  );
$$;

-- Helper: brand-level isolation check
CREATE OR REPLACE FUNCTION public.can_access_brand(p_brand_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.user_assignments ua
    WHERE ua.user_id = auth.uid()
      AND ua.is_active = true
      AND (ua.brand_id IS NULL OR ua.brand_id = p_brand_id)
  );
$$;

-- Helper: outlet-level operational isolation check
CREATE OR REPLACE FUNCTION public.can_access_outlet(p_outlet_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.user_assignments ua
    JOIN public.outlets o ON o.id = p_outlet_id
    WHERE ua.user_id = auth.uid()
      AND ua.is_active = true
      AND (
        -- Global assignment (e.g. finance_analyst across all brands)
        (ua.brand_id IS NULL AND ua.outlet_id IS NULL)
        -- Brand-wide assignment (e.g. brand_manager for that brand)
        OR (ua.brand_id = o.brand_id AND ua.outlet_id IS NULL)
        -- Strict outlet assignment (e.g. outlet_manager for this specific outlet)
        OR (ua.outlet_id = p_outlet_id)
      )
  );
$$;

-- Enable RLS across ALL 27 modules / tables
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addon_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_addon_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outlet_inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reorder_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outlet_product_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_configuration_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.global_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_brand_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_outlet_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_product_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_redemptions ENABLE ROW LEVEL SECURITY;

-- 1. Public Storefront Reads (Active Brands, Outlets, Catalog, Availability) + Admin Scoped Writes
CREATE POLICY brands_select_policy ON public.brands FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.can_access_brand(id));

CREATE POLICY brands_admin_write_policy ON public.brands FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR (public.has_permission('brands:manage') AND public.can_access_brand(id)))
  WITH CHECK (public.is_super_admin() OR (public.has_permission('brands:manage') AND public.can_access_brand(id)));

CREATE POLICY outlets_select_policy ON public.outlets FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.can_access_outlet(id));

CREATE POLICY outlets_admin_write_policy ON public.outlets FOR ALL
  TO authenticated
  USING (public.has_permission('outlets:manage') AND public.can_access_outlet(id))
  WITH CHECK (public.has_permission('outlets:manage') AND public.can_access_outlet(id));

-- 2. User Profiles & RBAC Metadata
CREATE POLICY profiles_self_or_admin_select ON public.user_profiles FOR SELECT
  TO authenticated
  USING (id = public.current_user_id() OR public.is_super_admin() OR public.has_permission('auth:manage'));

CREATE POLICY profiles_self_update ON public.user_profiles FOR UPDATE
  TO authenticated
  USING (id = public.current_user_id())
  WITH CHECK (id = public.current_user_id());

CREATE POLICY roles_read_authenticated ON public.roles FOR SELECT TO authenticated USING (true);
CREATE POLICY permissions_read_authenticated ON public.permissions FOR SELECT TO authenticated USING (true);
CREATE POLICY role_permissions_read_authenticated ON public.role_permissions FOR SELECT TO authenticated USING (true);

CREATE POLICY assignments_select_policy ON public.user_assignments FOR SELECT
  TO authenticated
  USING (user_id = public.current_user_id() OR public.is_super_admin());

CREATE POLICY assignments_super_admin_write ON public.user_assignments FOR ALL
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 3. Catalog: Categories, Products, Variants, Add-ons
CREATE POLICY categories_select_policy ON public.categories FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.can_access_brand(brand_id));

CREATE POLICY categories_write_policy ON public.categories FOR ALL
  TO authenticated
  USING (public.has_permission('menu:manage') AND public.can_access_brand(brand_id))
  WITH CHECK (public.has_permission('menu:manage') AND public.can_access_brand(brand_id));

CREATE POLICY products_select_policy ON public.products FOR SELECT
  TO anon, authenticated
  USING (is_archived = false OR public.can_access_brand(brand_id));

CREATE POLICY products_write_policy ON public.products FOR ALL
  TO authenticated
  USING (public.has_permission('menu:manage') AND public.can_access_brand(brand_id))
  WITH CHECK (public.has_permission('menu:manage') AND public.can_access_brand(brand_id));

CREATE POLICY variants_select_policy ON public.product_variants FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.can_access_brand(brand_id));

CREATE POLICY variants_write_policy ON public.product_variants FOR ALL
  TO authenticated
  USING (public.has_permission('menu:manage') AND public.can_access_brand(brand_id))
  WITH CHECK (public.has_permission('menu:manage') AND public.can_access_brand(brand_id));

CREATE POLICY addon_groups_select ON public.addon_groups FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY addon_groups_write ON public.addon_groups FOR ALL TO authenticated
  USING (public.has_permission('menu:manage') AND public.can_access_brand(brand_id))
  WITH CHECK (public.has_permission('menu:manage') AND public.can_access_brand(brand_id));

CREATE POLICY addons_select ON public.addons FOR SELECT TO anon, authenticated USING (is_active = true OR public.can_access_brand(brand_id));
CREATE POLICY addons_write ON public.addons FOR ALL TO authenticated
  USING (public.has_permission('menu:manage') AND public.can_access_brand(brand_id))
  WITH CHECK (public.has_permission('menu:manage') AND public.can_access_brand(brand_id));

CREATE POLICY product_addon_groups_select ON public.product_addon_groups FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY product_addon_groups_write ON public.product_addon_groups FOR ALL TO authenticated
  USING (public.has_permission('menu:manage') AND public.can_access_brand(brand_id))
  WITH CHECK (public.has_permission('menu:manage') AND public.can_access_brand(brand_id));

-- 4. Outlet Inventory, Reorder & Sold Out (Strictly Outlet-Isolated)
CREATE POLICY inventory_select_policy ON public.outlet_inventory_items FOR SELECT
  TO authenticated
  USING (public.has_permission('inventory:manage') AND public.can_access_outlet(outlet_id));

CREATE POLICY inventory_write_policy ON public.outlet_inventory_items FOR ALL
  TO authenticated
  USING (public.has_permission('inventory:manage') AND public.can_access_outlet(outlet_id))
  WITH CHECK (public.has_permission('inventory:manage') AND public.can_access_outlet(outlet_id));

CREATE POLICY reorder_select_policy ON public.reorder_requests FOR SELECT
  TO authenticated
  USING (public.has_permission('inventory:manage') AND public.can_access_outlet(outlet_id));

CREATE POLICY reorder_write_policy ON public.reorder_requests FOR ALL
  TO authenticated
  USING (public.has_permission('inventory:manage') AND public.can_access_outlet(outlet_id))
  WITH CHECK (public.has_permission('inventory:manage') AND public.can_access_outlet(outlet_id));

CREATE POLICY availability_public_read ON public.outlet_product_availability FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY availability_outlet_write ON public.outlet_product_availability FOR ALL
  TO authenticated
  USING (public.has_permission('menu:manage') AND public.can_access_outlet(outlet_id))
  WITH CHECK (public.has_permission('menu:manage') AND public.can_access_outlet(outlet_id));

-- 5. Customers, Addresses, Loyalty & Orders
CREATE POLICY customers_self_or_admin_select ON public.customers FOR SELECT
  TO authenticated
  USING (auth_user_id = public.current_user_id() OR public.has_permission('customers:view'));

CREATE POLICY customers_self_update ON public.customers FOR UPDATE
  TO authenticated
  USING (auth_user_id = public.current_user_id())
  WITH CHECK (auth_user_id = public.current_user_id());

CREATE POLICY addresses_self_policy ON public.customer_addresses FOR ALL
  TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());

CREATE POLICY orders_select_policy ON public.orders FOR SELECT
  TO authenticated
  USING (
    customer_id = public.current_customer_id()
    OR (
      (public.has_permission('orders:manage') OR public.has_permission('analytics:view') OR public.has_permission('payments:view'))
      AND public.can_access_outlet(outlet_id)
    )
  );

-- Direct order updates blocked for standard customers; admins mutate via validated RPC / outlet scope
CREATE POLICY orders_admin_update_policy ON public.orders FOR UPDATE
  TO authenticated
  USING (public.has_permission('orders:manage') AND public.can_access_outlet(outlet_id))
  WITH CHECK (public.has_permission('orders:manage') AND public.can_access_outlet(outlet_id));

CREATE POLICY order_items_select_policy ON public.order_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = public.current_customer_id()
          OR ((public.has_permission('orders:manage') OR public.has_permission('analytics:view')) AND public.can_access_outlet(o.outlet_id))
        )
    )
  );

CREATE POLICY order_history_select_policy ON public.order_status_history FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.customer_id = public.current_customer_id() OR (public.has_permission('orders:manage') AND public.can_access_outlet(o.outlet_id)))
    )
  );

CREATE POLICY loyalty_select_policy ON public.loyalty_ledger FOR SELECT
  TO authenticated
  USING (customer_id = public.current_customer_id() OR public.has_permission('customers:view'));

-- 6. Payments & Secrets Separation
CREATE POLICY payment_configs_admin_select ON public.payment_configurations FOR SELECT
  TO authenticated
  USING ((public.has_permission('payments:view') OR public.has_permission('settings:manage')) AND public.can_access_brand(brand_id));

CREATE POLICY payment_configs_super_admin_write ON public.payment_configurations FOR ALL
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- IMPORTANT: ZERO policies created on payment_configuration_secrets for anon/authenticated.
-- Only service_role (Edge Functions) may read/write gateway secrets.
REVOKE ALL ON public.payment_configuration_secrets FROM anon, authenticated;

-- Defense-in-depth: client roles cannot directly INSERT/UPDATE/DELETE immutable audit_logs
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;

CREATE POLICY payment_tx_select_policy ON public.payment_transactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = public.current_customer_id()
    )
    OR (public.has_permission('payments:view') AND public.can_access_outlet(outlet_id))
  );

CREATE POLICY refunds_select_policy ON public.refunds FOR SELECT
  TO authenticated
  USING (public.has_permission('payments:view') AND public.can_access_outlet(outlet_id));

CREATE POLICY refunds_write_policy ON public.refunds FOR INSERT
  TO authenticated
  WITH CHECK (public.has_permission('payments:refund') AND public.can_access_outlet(outlet_id));

-- 7. Staff, Notifications & Audit Logs
CREATE POLICY staff_select_policy ON public.staff_members FOR SELECT
  TO authenticated
  USING (public.has_permission('staff:manage') AND public.can_access_outlet(outlet_id));

CREATE POLICY staff_write_policy ON public.staff_members FOR ALL
  TO authenticated
  USING (public.has_permission('staff:manage') AND public.can_access_outlet(outlet_id))
  WITH CHECK (public.has_permission('staff:manage') AND public.can_access_outlet(outlet_id));

CREATE POLICY notifications_self_policy ON public.notifications FOR ALL
  TO authenticated
  USING (recipient_user_id = public.current_user_id())
  WITH CHECK (recipient_user_id = public.current_user_id());

CREATE POLICY audit_logs_select_policy ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR (public.has_permission('auth:manage') AND (brand_id IS NULL OR public.can_access_brand(brand_id)))
  );

-- 8. Global Offers (Independent of Selected Outlet, Gated by Permission 'offers:manage')
CREATE POLICY global_offers_select_policy ON public.global_offers FOR SELECT
  TO anon, authenticated
  USING (
    (status = 'active' AND end_date >= CURRENT_DATE)
    OR public.has_permission('offers:manage')
  );

CREATE POLICY global_offers_write_policy ON public.global_offers FOR ALL
  TO authenticated
  USING (public.has_permission('offers:manage'))
  WITH CHECK (public.has_permission('offers:manage'));

CREATE POLICY offer_brand_targets_select ON public.offer_brand_targets FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY offer_brand_targets_write ON public.offer_brand_targets FOR ALL TO authenticated
  USING (public.has_permission('offers:manage'))
  WITH CHECK (public.has_permission('offers:manage'));

CREATE POLICY offer_outlet_targets_select ON public.offer_outlet_targets FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY offer_outlet_targets_write ON public.offer_outlet_targets FOR ALL TO authenticated
  USING (public.has_permission('offers:manage'))
  WITH CHECK (public.has_permission('offers:manage'));

CREATE POLICY offer_product_targets_select ON public.offer_product_targets FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY offer_product_targets_write ON public.offer_product_targets FOR ALL TO authenticated
  USING (public.has_permission('offers:manage'))
  WITH CHECK (public.has_permission('offers:manage'));

CREATE POLICY offer_redemptions_select ON public.offer_redemptions FOR SELECT
  TO authenticated
  USING (
    customer_id = public.current_customer_id()
    OR public.has_permission('offers:manage')
    OR (public.has_permission('analytics:view') AND public.can_access_outlet(outlet_id))
  );
