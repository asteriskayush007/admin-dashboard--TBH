-- Migration 0011: Phase 2 RBAC Roles, Granular Permissions, Customer Privacy & New Table RLS

-- 1. Add missing Phase 1 RBAC permissions & roles safely
INSERT INTO public.permissions (code, description) VALUES
  ('availability:manage', 'Toggle outlet-scoped item availability and sold-out reasons'),
  ('printer:dispatch', 'View outlet print queue and trigger receipt reprints')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.roles (code, name, description, is_system) VALUES
  ('brand_admin', 'Brand Admin', 'Canonical brand-level administrator across menus, outlets, orders, payments, and brand offers.', true),
  ('kitchen_staff', 'Kitchen Staff', 'Kitchen operator for preparation status updates, reprints, and outlet-scoped Sold Out toggles.', true),
  ('offer_manager', 'Offer Manager', 'Global Offers specialist across TBH, The Bawaal Food, and Crave It.', true)
ON CONFLICT (code) DO NOTHING;

-- Super Admin inherits all newly added permissions
INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.code = 'super_admin'
ON CONFLICT DO NOTHING;

-- Brand Admin inherits brand operations permissions
INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard:view', 'brands:manage', 'outlets:manage', 'orders:manage',
  'menu:manage', 'availability:manage', 'inventory:manage', 'offers:manage',
  'payments:view', 'payments:refund', 'customers:view', 'analytics:view',
  'staff:manage', 'settings:manage', 'printer:dispatch'
)
WHERE r.code IN ('brand_admin', 'brand_manager')
ON CONFLICT DO NOTHING;

-- Outlet Manager receives availability + printer permissions
INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard:view', 'outlets:manage', 'orders:manage', 'availability:manage',
  'inventory:manage', 'customers:view', 'staff:manage', 'printer:dispatch'
)
WHERE r.code = 'outlet_manager'
ON CONFLICT DO NOTHING;

-- Kitchen Staff scoped exclusively to prep statuses, printer, and outlet Sold Out
INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard:view', 'orders:manage', 'availability:manage', 'printer:dispatch'
)
WHERE r.code = 'kitchen_staff'
ON CONFLICT DO NOTHING;

-- Offer Manager scoped strictly to independent Global Offers
INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard:view', 'offers:manage', 'analytics:view'
)
WHERE r.code IN ('offer_manager', 'marketing_manager')
ON CONFLICT DO NOTHING;

-- Update assignment trigger to enforce scope constraints on new role codes too
CREATE OR REPLACE FUNCTION public.enforce_assignment_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, auth
AS $$
DECLARE
  v_role_code TEXT;
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_actor UUID := auth.uid();
  v_actor_is_super BOOLEAN := false;
BEGIN
  SELECT code INTO v_role_code FROM public.roles WHERE id = NEW.role_id;
  IF v_role_code IS NULL THEN
    RAISE EXCEPTION 'Invalid role_id';
  END IF;

  IF v_role_code IN ('outlet_manager', 'kitchen_staff') AND NEW.outlet_id IS NULL THEN
    RAISE EXCEPTION '% assignment requires a non-null outlet_id', v_role_code;
  END IF;

  IF v_role_code IN ('brand_manager', 'brand_admin') AND NEW.brand_id IS NULL THEN
    RAISE EXCEPTION '% assignment requires a non-null brand_id', v_role_code;
  END IF;

  IF v_jwt_role = 'service_role' OR current_user IN ('postgres', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Unauthenticated assignment modification is forbidden';
  END IF;

  SELECT public.is_super_admin() INTO v_actor_is_super;

  IF NOT v_actor_is_super THEN
    RAISE EXCEPTION 'Only an existing super_admin or service_role may manage role assignments';
  END IF;

  IF NEW.user_id = v_actor AND v_role_code = 'super_admin' AND TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Self-granting super_admin is forbidden';
  END IF;

  RETURN NEW;
END;
$$;

-- Allow both availability:manage (kitchen_staff / outlet_manager) and menu:manage in RPC
CREATE OR REPLACE FUNCTION public.set_outlet_product_availability(
  p_outlet_id UUID,
  p_product_id UUID,
  p_is_available BOOLEAN,
  p_manual_status public.manual_stock_status,
  p_reason TEXT DEFAULT ''
)
RETURNS public.outlet_product_availability
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_brand_id UUID;
  v_product_brand_id UUID;
  v_row public.outlet_product_availability;
BEGIN
  IF NOT ((public.has_permission('availability:manage') OR public.has_permission('menu:manage')) AND public.can_access_outlet(p_outlet_id)) THEN
    RAISE EXCEPTION 'Forbidden: lacks availability permission for outlet %', p_outlet_id;
  END IF;

  SELECT brand_id INTO v_brand_id FROM public.outlets WHERE id = p_outlet_id;
  SELECT brand_id INTO v_product_brand_id FROM public.products WHERE id = p_product_id;

  IF v_brand_id IS NULL OR v_product_brand_id IS NULL THEN
    RAISE EXCEPTION 'Outlet or product does not exist';
  END IF;

  IF v_brand_id <> v_product_brand_id THEN
    RAISE EXCEPTION 'Cross-brand mismatch: product does not belong to outlet brand';
  END IF;

  INSERT INTO public.outlet_product_availability (
    outlet_id, product_id, brand_id, is_available, manual_status, reason, updated_by
  ) VALUES (
    p_outlet_id, p_product_id, v_brand_id, p_is_available, p_manual_status, COALESCE(p_reason, ''), auth.uid()
  )
  ON CONFLICT (outlet_id, product_id) DO UPDATE SET
    is_available = EXCLUDED.is_available,
    manual_status = EXCLUDED.manual_status,
    reason = EXCLUDED.reason,
    updated_by = auth.uid(),
    updated_at = NOW()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 2. Enable RLS across all new Phase 2 tables
ALTER TABLE public.outlet_operating_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outlet_service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sold_out_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.printer_jobs ENABLE ROW LEVEL SECURITY;

-- Public storefront read + outlet-scoped admin write on operating hours & service areas
CREATE POLICY outlet_hours_select ON public.outlet_operating_hours FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY outlet_hours_write ON public.outlet_operating_hours FOR ALL
  TO authenticated
  USING (public.has_permission('outlets:manage') AND public.can_access_outlet(outlet_id))
  WITH CHECK (public.has_permission('outlets:manage') AND public.can_access_outlet(outlet_id));

CREATE POLICY outlet_service_areas_select ON public.outlet_service_areas FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.can_access_outlet(outlet_id));

CREATE POLICY outlet_service_areas_write ON public.outlet_service_areas FOR ALL
  TO authenticated
  USING (public.has_permission('outlets:manage') AND public.can_access_outlet(outlet_id))
  WITH CHECK (public.has_permission('outlets:manage') AND public.can_access_outlet(outlet_id));

-- Product images
CREATE POLICY product_images_select ON public.product_images FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY product_images_write ON public.product_images FOR ALL
  TO authenticated
  USING (public.has_permission('menu:manage') AND public.can_access_brand(brand_id))
  WITH CHECK (public.has_permission('menu:manage') AND public.can_access_brand(brand_id));

-- Sold out availability policy expansion for kitchen_staff / outlet_manager
DROP POLICY IF EXISTS availability_outlet_write ON public.outlet_product_availability;
CREATE POLICY availability_outlet_write ON public.outlet_product_availability FOR ALL
  TO authenticated
  USING ((public.has_permission('availability:manage') OR public.has_permission('menu:manage')) AND public.can_access_outlet(outlet_id))
  WITH CHECK ((public.has_permission('availability:manage') OR public.has_permission('menu:manage')) AND public.can_access_outlet(outlet_id));

-- Sold-out audit records (outlet-scoped read; trigger/admin append)
CREATE POLICY sold_out_records_select ON public.sold_out_records FOR SELECT
  TO authenticated
  USING ((public.has_permission('availability:manage') OR public.has_permission('menu:manage') OR public.has_permission('analytics:view')) AND public.can_access_outlet(outlet_id));

-- Tighten Customer & Loyalty Isolation: Brand/Outlet admins can only inspect customers who ordered at their authorized brand/outlet!
DROP POLICY IF EXISTS customers_self_or_admin_select ON public.customers;
CREATE POLICY customers_self_or_admin_select ON public.customers FOR SELECT
  TO authenticated
  USING (
    auth_user_id = public.current_user_id()
    OR public.is_super_admin()
    OR (
      public.has_permission('customers:view')
      AND EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.customer_id = public.customers.id AND public.can_access_outlet(o.outlet_id)
      )
    )
  );

DROP POLICY IF EXISTS loyalty_select_policy ON public.loyalty_ledger;
CREATE POLICY loyalty_select_policy ON public.loyalty_ledger FOR SELECT
  TO authenticated
  USING (
    customer_id = public.current_customer_id()
    OR public.is_super_admin()
    OR (public.has_permission('customers:view') AND public.can_access_brand(brand_id))
  );

-- Customer favorites (strictly owner-isolated)
CREATE POLICY customer_favorites_self ON public.customer_favorites FOR ALL
  TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());

-- Order item addons mirror parent order access
CREATE POLICY order_item_addons_select ON public.order_item_addons FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id = order_item_id
        AND (
          o.customer_id = public.current_customer_id()
          OR ((public.has_permission('orders:manage') OR public.has_permission('analytics:view')) AND public.can_access_outlet(o.outlet_id))
        )
    )
  );

-- Payment webhook events: ZERO anon/authenticated access (service_role only)
REVOKE ALL ON public.payment_webhook_events FROM anon, authenticated;

-- Prevent global Offer/Marketing roles from reading raw private customer orders PII:
-- only super_admin or outlet-authorized orders:manage / payments:view roles may read raw orders/order_items.
DROP POLICY IF EXISTS orders_select_policy ON public.orders;
CREATE POLICY orders_select_policy ON public.orders FOR SELECT
  TO authenticated
  USING (
    customer_id = public.current_customer_id()
    OR (
      (public.is_super_admin() OR public.has_permission('orders:manage') OR public.has_permission('payments:view'))
      AND public.can_access_outlet(outlet_id)
    )
  );

DROP POLICY IF EXISTS order_items_select_policy ON public.order_items;
CREATE POLICY order_items_select_policy ON public.order_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = public.current_customer_id()
          OR ((public.is_super_admin() OR public.has_permission('orders:manage') OR public.has_permission('payments:view')) AND public.can_access_outlet(o.outlet_id))
        )
    )
  );

-- Printer jobs: Outlet-scoped operators only
CREATE POLICY printer_jobs_select ON public.printer_jobs FOR SELECT
  TO authenticated
  USING ((public.has_permission('printer:dispatch') OR public.has_permission('orders:manage')) AND public.can_access_outlet(outlet_id));
