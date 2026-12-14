-- Migration 0008: Server-Side RPCs (Order Transitions, Sold-Out Controls, Offer Eligibility) & Audit Triggers

-- 1. Automatic Audit Trigger Helper
CREATE OR REPLACE FUNCTION public.write_audit_log_entry()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_brand_id UUID;
  v_outlet_id UUID;
  v_target_id TEXT;
  v_row JSONB;
BEGIN
  v_row := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  v_brand_id := NULLIF(v_row->>'brand_id', '')::uuid;
  v_outlet_id := NULLIF(v_row->>'outlet_id', '')::uuid;
  v_target_id := COALESCE(v_row->>'id', CONCAT_WS(':', v_row->>'outlet_id', v_row->>'product_id'), 'unknown');

  INSERT INTO public.audit_logs (
    actor_user_id,
    action,
    target_table,
    target_id,
    brand_id,
    outlet_id,
    old_data,
    new_data
  ) VALUES (
    auth.uid(),
    TG_OP,
    TG_TABLE_NAME,
    v_target_id,
    v_brand_id,
    v_outlet_id,
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_audit_user_assignments
  AFTER INSERT OR UPDATE OR DELETE ON public.user_assignments
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log_entry();

CREATE TRIGGER trg_audit_availability
  AFTER INSERT OR UPDATE ON public.outlet_product_availability
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log_entry();

CREATE TRIGGER trg_audit_payment_configs
  AFTER INSERT OR UPDATE OR DELETE ON public.payment_configurations
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log_entry();

CREATE TRIGGER trg_audit_global_offers
  AFTER INSERT OR UPDATE OR DELETE ON public.global_offers
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log_entry();

-- 2. Validated Order Status Transition State Machine
CREATE OR REPLACE FUNCTION public.is_valid_order_transition(
  p_from public.order_status,
  p_to public.order_status
)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_from
    WHEN 'pending' THEN p_to IN ('confirmed', 'cancelled')
    WHEN 'confirmed' THEN p_to IN ('preparing', 'cancelled')
    WHEN 'preparing' THEN p_to IN ('ready', 'cancelled')
    WHEN 'ready' THEN p_to IN ('out_for_delivery', 'delivered')
    WHEN 'out_for_delivery' THEN p_to = 'delivered'
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION public.transition_order_status(
  p_order_id UUID,
  p_next_status public.order_status,
  p_note TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_order public.orders;
  v_prev_status public.order_status;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id;
  END IF;

  IF NOT (public.has_permission('orders:manage') AND public.can_access_outlet(v_order.outlet_id)) THEN
    RAISE EXCEPTION 'Forbidden: lacks orders:manage permission for outlet %', v_order.outlet_id;
  END IF;

  IF NOT public.is_valid_order_transition(v_order.status, p_next_status) THEN
    RAISE EXCEPTION 'Invalid status transition from % to %', v_order.status, p_next_status;
  END IF;

  v_prev_status := v_order.status;

  UPDATE public.orders
  SET status = p_next_status, updated_at = NOW()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (
    order_id, brand_id, outlet_id, from_status, to_status, actor_user_id, actor_type, note
  ) VALUES (
    v_order.id, v_order.brand_id, v_order.outlet_id, v_prev_status, p_next_status, auth.uid(), 'admin', p_note
  );

  INSERT INTO public.audit_logs (
    actor_user_id, action, target_table, target_id, brand_id, outlet_id, new_data
  ) VALUES (
    auth.uid(), 'TRANSITION_ORDER', 'orders', v_order.id::text, v_order.brand_id, v_order.outlet_id,
    jsonb_build_object('to_status', p_next_status, 'note', p_note)
  );

  RETURN v_order;
END;
$$;

-- 3. Server-Side Outlet-Isolated Sold-Out Toggle RPC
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
  IF NOT (public.has_permission('menu:manage') AND public.can_access_outlet(p_outlet_id)) THEN
    RAISE EXCEPTION 'Forbidden: lacks menu:manage permission for outlet %', p_outlet_id;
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

-- 4. Server-Side Global Offer Eligibility Check (handles brands, outlets, exclusions, expiry, products)
CREATE OR REPLACE FUNCTION public.is_offer_eligible_for_context(
  p_offer_id UUID,
  p_brand_id UUID,
  p_outlet_id UUID,
  p_order_subtotal_paise INTEGER,
  p_product_ids UUID[] DEFAULT '{}'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_offer public.global_offers;
  v_brand_match BOOLEAN;
  v_outlet_excluded BOOLEAN;
  v_outlet_included BOOLEAN;
  v_product_match BOOLEAN;
BEGIN
  SELECT * INTO v_offer FROM public.global_offers WHERE id = p_offer_id;
  IF NOT FOUND THEN RETURN false; END IF;

  -- Business rule: Expired, paused, draft, or archived offers are NEVER valid
  IF v_offer.status <> 'active' THEN RETURN false; END IF;
  IF CURRENT_DATE < v_offer.start_date OR CURRENT_DATE > v_offer.end_date THEN RETURN false; END IF;
  IF p_order_subtotal_paise < v_offer.min_order_paise THEN RETURN false; END IF;

  -- Check brand targeting
  IF v_offer.brand_scope_mode = 'all' THEN
    v_brand_match := true;
  ELSE
    SELECT EXISTS (
      SELECT 1 FROM public.offer_brand_targets obt
      WHERE obt.offer_id = p_offer_id AND obt.brand_id = p_brand_id
    ) INTO v_brand_match;
  END IF;
  IF NOT v_brand_match THEN RETURN false; END IF;

  -- Check outlet-specific exclusions (Rule #5)
  SELECT EXISTS (
    SELECT 1 FROM public.offer_outlet_targets oot
    WHERE oot.offer_id = p_offer_id AND oot.outlet_id = p_outlet_id AND oot.target_mode = 'exclude'
  ) INTO v_outlet_excluded;
  IF v_outlet_excluded THEN RETURN false; END IF;

  -- Check outlet inclusion mode
  IF v_offer.outlet_scope_mode = 'selected' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.offer_outlet_targets oot
      WHERE oot.offer_id = p_offer_id AND oot.outlet_id = p_outlet_id AND oot.target_mode = 'include'
    ) INTO v_outlet_included;
    IF NOT v_outlet_included THEN RETURN false; END IF;
  END IF;

  -- Check product/category targeting
  IF v_offer.product_scope_mode = 'dishes' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.offer_product_targets opt
      WHERE opt.offer_id = p_offer_id AND opt.product_id = ANY(p_product_ids)
    ) INTO v_product_match;
    IF NOT v_product_match THEN RETURN false; END IF;
  ELSIF v_offer.product_scope_mode = 'categories' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.offer_product_targets opt
      JOIN public.products pr ON pr.category_id = opt.category_id AND pr.brand_id = p_brand_id
      WHERE opt.offer_id = p_offer_id AND pr.id = ANY(p_product_ids)
    ) INTO v_product_match;
    IF NOT v_product_match THEN RETURN false; END IF;
  END IF;

  RETURN true;
END;
$$;
