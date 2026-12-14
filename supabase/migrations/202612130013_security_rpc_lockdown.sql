-- Migration 0013: Forward-Only Security Remediation for SECURITY DEFINER RPCs
-- Locks down server-only checkout, payment settlement, and offer calculation RPCs strictly to service_role,
-- eliminates unreliable `current_user` checks inside SECURITY DEFINER functions,
-- strengthens payment replay/idempotency checks, and revokes unnecessary anon/PUBLIC grants.

-- =============================================================================
-- 1. Harden create_verified_order(): Strict service_role-only execution
-- =============================================================================
CREATE OR REPLACE FUNCTION public.create_verified_order(
  p_brand_id UUID,
  p_outlet_id UUID,
  p_customer_id UUID,
  p_address_snapshot JSONB,
  p_payment_method TEXT,
  p_items JSONB,
  p_idempotency_key TEXT,
  p_offer_id UUID DEFAULT NULL,
  p_delivery_instruction TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_existing public.orders;
  v_order public.orders;
  v_item JSONB;
  v_product_id UUID;
  v_variant_id UUID;
  v_qty INTEGER;
  v_unit_paise INTEGER;
  v_prod_name TEXT;
  v_portion public.portion_option;
  v_is_avail BOOLEAN;
  v_price_override INTEGER;
  v_subtotal INTEGER := 0;
  v_product_ids UUID[] := '{}';
  v_delivery_paise INTEGER := 0;
  v_tax_paise INTEGER := 0;
  v_discount_paise INTEGER := 0;
  v_total_paise INTEGER := 0;
  v_paid_orders_count INTEGER := 0;
  v_is_loyalty_free BOOLEAN := false;
  v_brand_prefix TEXT;
  v_order_num TEXT;
  v_customer_exists BOOLEAN := false;
  v_jwt_role TEXT := NULLIF(current_setting('request.jwt.claim.role', true), '');
  v_active_role TEXT := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
BEGIN
  -- Never rely on `current_user` inside SECURITY DEFINER (it evaluates to function owner 'postgres').
  IF NOT (
    v_jwt_role = 'service_role'
    OR (
      v_jwt_role IS NULL
      AND session_user IN ('postgres', 'service_role', 'supabase_admin')
      AND v_active_role NOT IN ('anon', 'authenticated')
    )
  ) THEN
    RAISE EXCEPTION 'Forbidden: create_verified_order may only be executed by server service_role';
  END IF;

  IF p_idempotency_key IS NULL OR LENGTH(TRIM(p_idempotency_key)) < 6 THEN
    RAISE EXCEPTION 'idempotency_key is required';
  END IF;

  IF p_payment_method NOT IN ('cod', 'upi_online', 'card', 'wallet') THEN
    RAISE EXCEPTION 'Unsupported payment_method: %', p_payment_method;
  END IF;

  -- Idempotency deduplication scoped with customer ownership verification
  SELECT * INTO v_existing FROM public.orders WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.customer_id IS DISTINCT FROM p_customer_id THEN
      RAISE EXCEPTION 'Forbidden: idempotency_key belongs to another customer';
    END IF;
    RETURN v_existing;
  END IF;

  -- Lock customer row to serialize concurrent 8+1 loyalty / offer-limit checks
  SELECT true INTO v_customer_exists
  FROM public.customers
  WHERE id = p_customer_id AND is_active = true
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active customer % not found', p_customer_id;
  END IF;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  -- Validate outlet belongs to brand and is actively accepting orders
  PERFORM 1
  FROM public.outlets
  WHERE id = p_outlet_id
    AND brand_id = p_brand_id
    AND is_active = true
    AND operational_status = 'open';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Outlet is unavailable or does not match brand';
  END IF;

  -- Compute authoritative subtotal & enforce outlet-level Sold Out availability
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_variant_id := (v_item->>'variant_id')::uuid;
    v_qty := COALESCE((v_item->>'quantity')::integer, 0);

    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be positive';
    END IF;

    SELECT p.name, pv.portion_key, pv.price_paise
    INTO v_prod_name, v_portion, v_unit_paise
    FROM public.products p
    JOIN public.product_variants pv ON pv.product_id = p.id
    WHERE p.id = v_product_id
      AND pv.id = v_variant_id
      AND p.brand_id = p_brand_id
      AND p.is_archived = false
      AND pv.is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid product/variant for brand %', p_brand_id;
    END IF;

    SELECT opa.is_available, opa.price_override_paise
    INTO v_is_avail, v_price_override
    FROM public.outlet_product_availability opa
    WHERE opa.outlet_id = p_outlet_id AND opa.product_id = v_product_id;

    IF FOUND AND v_is_avail = false THEN
      RAISE EXCEPTION 'Item "%" is currently sold out at this outlet', v_prod_name;
    END IF;

    IF v_price_override IS NOT NULL THEN
      v_unit_paise := v_price_override;
    END IF;

    v_subtotal := v_subtotal + (v_unit_paise * v_qty);
    v_product_ids := array_append(v_product_ids, v_product_id);
  END LOOP;

  -- Server-verified 8+1 Loyalty Milestone (only completed earn_order entries count)
  SELECT COUNT(*) INTO v_paid_orders_count
  FROM public.loyalty_ledger
  WHERE customer_id = p_customer_id AND entry_type = 'earn_order';

  v_is_loyalty_free := (
    v_paid_orders_count > 0
    AND (v_paid_orders_count % 8 = 0)
    AND (
      SELECT COUNT(*)
      FROM public.loyalty_ledger
      WHERE customer_id = p_customer_id AND entry_type = 'redeem_ninth_free'
    ) < (v_paid_orders_count / 8)
  );

  IF v_is_loyalty_free THEN
    v_delivery_paise := 0;
    v_tax_paise := 0;
    v_discount_paise := v_subtotal;
    v_total_paise := 0;
  ELSE
    IF p_offer_id IS NOT NULL THEN
      IF NOT public.is_offer_eligible_for_context(p_offer_id, p_brand_id, p_outlet_id, v_subtotal, v_product_ids, p_customer_id) THEN
        RAISE EXCEPTION 'Offer is not eligible for this order, brand, outlet, or usage limit';
      END IF;
      v_discount_paise := public.calculate_offer_discount_paise(p_offer_id, v_subtotal);
    END IF;

    v_delivery_paise := CASE WHEN v_subtotal >= 49900 THEN 0 ELSE 3500 END;
    v_tax_paise := ROUND(v_subtotal * 0.05)::integer;
    v_total_paise := GREATEST(0, v_subtotal + v_delivery_paise + v_tax_paise - v_discount_paise);
  END IF;

  SELECT UPPER(short_name) INTO v_brand_prefix FROM public.brands WHERE id = p_brand_id;
  v_order_num := COALESCE(NULLIF(regexp_replace(v_brand_prefix, '[^A-Z0-9]', '', 'g'), ''), 'ORD')
                 || '-' || nextval('public.order_number_seq')::text;

  INSERT INTO public.orders (
    order_number, brand_id, outlet_id, customer_id, address_snapshot, delivery_instruction,
    subtotal_paise, delivery_charge_paise, tax_paise, discount_paise, total_paise,
    applied_offer_id, is_loyalty_reward_order, payment_method, payment_status, status, idempotency_key
  ) VALUES (
    v_order_num, p_brand_id, p_outlet_id, p_customer_id, p_address_snapshot, p_delivery_instruction,
    v_subtotal, v_delivery_paise, v_tax_paise, v_discount_paise, v_total_paise,
    CASE WHEN v_is_loyalty_free THEN NULL ELSE p_offer_id END,
    v_is_loyalty_free,
    p_payment_method,
    CASE WHEN v_total_paise = 0 THEN 'paid'::public.payment_status ELSE 'pending'::public.payment_status END,
    CASE WHEN v_total_paise = 0 OR p_payment_method = 'cod' THEN 'confirmed'::public.order_status ELSE 'pending'::public.order_status END,
    p_idempotency_key
  ) RETURNING * INTO v_order;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_variant_id := (v_item->>'variant_id')::uuid;
    v_qty := (v_item->>'quantity')::integer;

    SELECT p.name, pv.portion_key, COALESCE(opa.price_override_paise, pv.price_paise)
    INTO v_prod_name, v_portion, v_unit_paise
    FROM public.products p
    JOIN public.product_variants pv ON pv.product_id = p.id
    LEFT JOIN public.outlet_product_availability opa ON opa.outlet_id = p_outlet_id AND opa.product_id = p.id
    WHERE p.id = v_product_id AND pv.id = v_variant_id;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id, product_name_snapshot, portion_snapshot, unit_price_paise, quantity, line_total_paise, instructions
    ) VALUES (
      v_order.id, v_product_id, v_variant_id, v_prod_name, v_portion, v_unit_paise, v_qty, v_unit_paise * v_qty, v_item->>'instructions'
    );
  END LOOP;

  INSERT INTO public.order_status_history (
    order_id, brand_id, outlet_id, from_status, to_status, actor_type, note
  ) VALUES (
    v_order.id, p_brand_id, p_outlet_id, NULL, v_order.status, 'system', 'Verified server checkout initialized'
  );

  IF NOT v_is_loyalty_free AND p_offer_id IS NOT NULL AND v_discount_paise > 0 THEN
    INSERT INTO public.offer_redemptions (
      offer_id, order_id, brand_id, outlet_id, customer_id, discount_applied_paise
    ) VALUES (
      p_offer_id, v_order.id, p_brand_id, p_outlet_id, p_customer_id, v_discount_paise
    );
  END IF;

  IF v_is_loyalty_free THEN
    INSERT INTO public.loyalty_ledger (customer_id, order_id, brand_id, entry_type)
    VALUES (p_customer_id, v_order.id, p_brand_id, 'redeem_ninth_free')
    ON CONFLICT (order_id) DO NOTHING;
  ELSIF p_payment_method = 'cod' THEN
    INSERT INTO public.loyalty_ledger (customer_id, order_id, brand_id, entry_type)
    VALUES (p_customer_id, v_order.id, p_brand_id, 'earn_order')
    ON CONFLICT (order_id) DO NOTHING;
  END IF;

  INSERT INTO public.audit_logs (
    action, target_table, target_id, brand_id, outlet_id, new_data
  ) VALUES (
    'CREATE_VERIFIED_ORDER', 'orders', v_order.id::text, p_brand_id, p_outlet_id,
    jsonb_build_object('order_number', v_order.order_number, 'total_paise', v_total_paise, 'payment_method', p_payment_method)
  );

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.create_verified_order(UUID, UUID, UUID, JSONB, TEXT, JSONB, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_verified_order(UUID, UUID, UUID, JSONB, TEXT, JSONB, TEXT, UUID, TEXT) TO service_role;

-- =============================================================================
-- 2. Harden finalize_verified_payment(): Replace current_user + fix NULL idempotency & state guard
-- =============================================================================
CREATE OR REPLACE FUNCTION public.finalize_verified_payment(
  p_order_id UUID,
  p_provider public.payment_provider,
  p_provider_order_id TEXT,
  p_provider_payment_id TEXT,
  p_webhook_event_id TEXT,
  p_amount_paise INTEGER,
  p_status public.payment_status,
  p_signature_verified BOOLEAN
)
RETURNS public.payment_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_order public.orders;
  v_tx public.payment_transactions;
  v_jwt_role TEXT := NULLIF(current_setting('request.jwt.claim.role', true), '');
  v_active_role TEXT := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_event_id TEXT := NULLIF(TRIM(p_webhook_event_id), '');
  v_payment_id TEXT := NULLIF(TRIM(p_provider_payment_id), '');
BEGIN
  IF NOT (
    v_jwt_role = 'service_role'
    OR (
      v_jwt_role IS NULL
      AND session_user IN ('postgres', 'service_role', 'supabase_admin')
      AND v_active_role NOT IN ('anon', 'authenticated')
    )
  ) THEN
    RAISE EXCEPTION 'Forbidden: only verified server webhook/service_role may finalize payments';
  END IF;

  IF NOT p_signature_verified THEN
    RAISE EXCEPTION 'Payment signature verification failed';
  END IF;

  IF v_event_id IS NULL THEN
    RAISE EXCEPTION 'webhook_event_id is required for idempotent payment settlement';
  END IF;

  -- Idempotency on webhook event ID
  SELECT * INTO v_tx FROM public.payment_transactions WHERE webhook_event_id = v_event_id;
  IF FOUND THEN
    RETURN v_tx;
  END IF;

  -- Replay protection across callback vs webhook using provider_payment_id
  IF v_payment_id IS NOT NULL AND p_status = 'paid' THEN
    SELECT * INTO v_tx
    FROM public.payment_transactions
    WHERE order_id = p_order_id
      AND provider_payment_id = v_payment_id
      AND status = 'paid'
    LIMIT 1;
    IF FOUND THEN
      RETURN v_tx;
    END IF;
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id;
  END IF;

  -- Never downgrade an already-paid order back to failed on out-of-order callbacks
  IF v_order.payment_status = 'paid' AND p_status <> 'paid' THEN
    RAISE EXCEPTION 'Order % is already paid and cannot be transitioned to %', p_order_id, p_status;
  END IF;

  IF p_status = 'paid' AND p_amount_paise <> v_order.total_paise THEN
    RAISE EXCEPTION 'Payment amount mismatch (expected %, received %)', v_order.total_paise, p_amount_paise;
  END IF;

  INSERT INTO public.payment_transactions (
    order_id, brand_id, outlet_id, provider, provider_order_id, provider_payment_id,
    webhook_event_id, amount_paise, status, signature_verified
  ) VALUES (
    v_order.id, v_order.brand_id, v_order.outlet_id, p_provider, p_provider_order_id, v_payment_id,
    v_event_id, p_amount_paise, p_status, true
  ) RETURNING * INTO v_tx;

  UPDATE public.orders
  SET payment_status = p_status,
      status = CASE
        WHEN p_status = 'paid' AND status = 'pending' THEN 'confirmed'::public.order_status
        WHEN p_status = 'failed' AND status = 'pending' THEN 'cancelled'::public.order_status
        ELSE status
      END
  WHERE id = v_order.id;

  IF p_status = 'paid' AND NOT v_order.is_loyalty_reward_order THEN
    INSERT INTO public.loyalty_ledger (customer_id, order_id, brand_id, entry_type)
    VALUES (v_order.customer_id, v_order.id, v_order.brand_id, 'earn_order')
    ON CONFLICT (order_id) DO NOTHING;
  END IF;

  INSERT INTO public.audit_logs (
    action, target_table, target_id, brand_id, outlet_id, new_data
  ) VALUES (
    'PAYMENT_WEBHOOK_VERIFIED', 'payment_transactions', v_tx.id::text, v_order.brand_id, v_order.outlet_id,
    jsonb_build_object('order_id', v_order.id, 'status', p_status, 'amount_paise', p_amount_paise, 'webhook_event_id', v_event_id)
  );

  RETURN v_tx;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_verified_payment(UUID, public.payment_provider, TEXT, TEXT, TEXT, INTEGER, public.payment_status, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_verified_payment(UUID, public.payment_provider, TEXT, TEXT, TEXT, INTEGER, public.payment_status, BOOLEAN) TO service_role;

-- =============================================================================
-- 3. Lock Down Offer Eligibility & Discount Calculation RPCs to service_role
-- (Prevents anon/authenticated probing of private/draft offers and p_customer_id usage counts)
-- =============================================================================
REVOKE ALL ON FUNCTION public.is_offer_eligible_for_context(UUID, UUID, UUID, INTEGER, UUID[], UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_offer_eligible_for_context(UUID, UUID, UUID, INTEGER, UUID[], UUID) TO service_role;

REVOKE ALL ON FUNCTION public.calculate_offer_discount_paise(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_offer_discount_paise(UUID, INTEGER) TO service_role;

-- =============================================================================
-- 4. Harden Admin Operational RPCs & Trigger Functions
-- =============================================================================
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
  v_jwt_role TEXT := NULLIF(current_setting('request.jwt.claim.role', true), '');
  v_active_role TEXT := COALESCE(NULLIF(current_setting('role', true), ''), 'none');
  v_is_server BOOLEAN := (
    v_jwt_role = 'service_role'
    OR (
      v_jwt_role IS NULL
      AND session_user IN ('postgres', 'service_role', 'supabase_admin')
      AND v_active_role NOT IN ('anon', 'authenticated')
    )
  );
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id;
  END IF;

  IF NOT v_is_server
     AND NOT (public.has_permission('orders:manage') AND public.can_access_outlet(v_order.outlet_id)) THEN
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
    v_order.id,
    v_order.brand_id,
    v_order.outlet_id,
    v_prev_status,
    p_next_status,
    auth.uid(),
    CASE WHEN v_is_server THEN 'system' ELSE 'admin' END,
    p_note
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

REVOKE ALL ON FUNCTION public.transition_order_status(UUID, public.order_status, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_order_status(UUID, public.order_status, TEXT) TO authenticated, service_role;

-- Admin Dashboard calls set_outlet_product_availability as authenticated user; block anon/PUBLIC default grant
REVOKE ALL ON FUNCTION public.set_outlet_product_availability(UUID, UUID, BOOLEAN, public.manual_stock_status, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_outlet_product_availability(UUID, UUID, BOOLEAN, public.manual_stock_status, TEXT) TO authenticated, service_role;

-- Trigger functions are never RPC-callable; revoke execute defensively
REVOKE ALL ON FUNCTION public.write_audit_log_entry() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_sold_out_record() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_customer_self_update() FROM PUBLIC, anon, authenticated;
