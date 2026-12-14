-- Migration 0009: Offer Usage Limits, Server-Authoritative Order Creation, and Verified Payment/Refund Settlement

-- 1. Add Usage Limits to Global Offers
ALTER TABLE public.global_offers
  ADD COLUMN IF NOT EXISTS max_total_redemptions INTEGER CHECK (max_total_redemptions IS NULL OR max_total_redemptions > 0),
  ADD COLUMN IF NOT EXISTS max_redemptions_per_user INTEGER CHECK (max_redemptions_per_user IS NULL OR max_redemptions_per_user > 0);

-- 2. Upgrade Global Offer Eligibility Check (supports brand, outlet include/exclude, products, validity, AND usage limits)
DROP FUNCTION IF EXISTS public.is_offer_eligible_for_context(UUID, UUID, UUID, INTEGER, UUID[]);

CREATE OR REPLACE FUNCTION public.is_offer_eligible_for_context(
  p_offer_id UUID,
  p_brand_id UUID,
  p_outlet_id UUID,
  p_order_subtotal_paise INTEGER,
  p_product_ids UUID[] DEFAULT '{}',
  p_customer_id UUID DEFAULT NULL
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
  v_total_uses INTEGER;
  v_user_uses INTEGER;
BEGIN
  SELECT * INTO v_offer FROM public.global_offers WHERE id = p_offer_id;
  IF NOT FOUND THEN RETURN false; END IF;

  -- Expired, paused, draft, or archived offers are NEVER valid
  IF v_offer.status <> 'active' THEN RETURN false; END IF;
  IF CURRENT_DATE < v_offer.start_date OR CURRENT_DATE > v_offer.end_date THEN RETURN false; END IF;
  IF p_order_subtotal_paise < v_offer.min_order_paise THEN RETURN false; END IF;

  -- Usage limit checks (global & per-customer)
  IF v_offer.max_total_redemptions IS NOT NULL THEN
    SELECT COUNT(*) INTO v_total_uses FROM public.offer_redemptions WHERE offer_id = p_offer_id;
    IF v_total_uses >= v_offer.max_total_redemptions THEN
      RETURN false;
    END IF;
  END IF;

  IF p_customer_id IS NOT NULL AND v_offer.max_redemptions_per_user IS NOT NULL THEN
    SELECT COUNT(*) INTO v_user_uses
    FROM public.offer_redemptions
    WHERE offer_id = p_offer_id AND customer_id = p_customer_id;
    IF v_user_uses >= v_offer.max_redemptions_per_user THEN
      RETURN false;
    END IF;
  END IF;

  -- Brand targeting
  IF v_offer.brand_scope_mode = 'all' THEN
    v_brand_match := true;
  ELSE
    SELECT EXISTS (
      SELECT 1 FROM public.offer_brand_targets obt
      WHERE obt.offer_id = p_offer_id AND obt.brand_id = p_brand_id
    ) INTO v_brand_match;
  END IF;
  IF NOT v_brand_match THEN RETURN false; END IF;

  -- Outlet-specific exclusions
  SELECT EXISTS (
    SELECT 1 FROM public.offer_outlet_targets oot
    WHERE oot.offer_id = p_offer_id AND oot.outlet_id = p_outlet_id AND oot.target_mode = 'exclude'
  ) INTO v_outlet_excluded;
  IF v_outlet_excluded THEN RETURN false; END IF;

  -- Outlet inclusion mode
  IF v_offer.outlet_scope_mode = 'selected' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.offer_outlet_targets oot
      WHERE oot.offer_id = p_offer_id AND oot.outlet_id = p_outlet_id AND oot.target_mode = 'include'
    ) INTO v_outlet_included;
    IF NOT v_outlet_included THEN RETURN false; END IF;
  END IF;

  -- Product/category targeting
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

-- 3. Server-Side Offer Discount Computation (with cap enforcement)
CREATE OR REPLACE FUNCTION public.calculate_offer_discount_paise(
  p_offer_id UUID,
  p_subtotal_paise INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_offer public.global_offers;
  v_raw INTEGER := 0;
BEGIN
  SELECT * INTO v_offer FROM public.global_offers WHERE id = p_offer_id;
  IF NOT FOUND THEN RETURN 0; END IF;

  IF v_offer.discount_kind = 'percentage' THEN
    v_raw := ROUND((p_subtotal_paise::numeric * COALESCE(v_offer.percentage_value, 0)) / 100.0)::integer;
  ELSIF v_offer.discount_kind = 'flat' THEN
    v_raw := COALESCE(v_offer.flat_amount_paise, 0);
  ELSIF v_offer.discount_kind = 'product_specific' THEN
    v_raw := COALESCE(v_offer.product_discount_paise, 0);
  ELSIF v_offer.discount_kind = 'bogo' THEN
    v_raw := COALESCE(v_offer.max_discount_cap_paise, ROUND(p_subtotal_paise * 0.5)::integer);
  END IF;

  IF v_offer.max_discount_cap_paise IS NOT NULL THEN
    v_raw := LEAST(v_raw, v_offer.max_discount_cap_paise);
  END IF;

  RETURN GREATEST(0, LEAST(v_raw, p_subtotal_paise));
END;
$$;

-- 4. Server-Authoritative Order Placement RPC
-- Never trusts frontend total, coupon discount, loyalty flag, or payment_status.
-- Payload item JSON shape: [{"product_id": uuid, "variant_id": uuid, "quantity": int, "instructions": text}]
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
  v_customer_owner UUID;
BEGIN
  IF p_idempotency_key IS NULL OR LENGTH(TRIM(p_idempotency_key)) < 6 THEN
    RAISE EXCEPTION 'idempotency_key is required';
  END IF;

  -- Idempotency deduplication
  SELECT * INTO v_existing FROM public.orders WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  -- Lock customer row & verify authorization if called as authenticated user
  SELECT auth_user_id INTO v_customer_owner FROM public.customers WHERE id = p_customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer % not found', p_customer_id;
  END IF;

  IF COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'service_role')
     AND v_customer_owner IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Forbidden: customer mismatch';
  END IF;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  -- Validate outlet belongs to brand and is open
  PERFORM 1 FROM public.outlets
  WHERE id = p_outlet_id AND brand_id = p_brand_id AND is_active = true AND operational_status = 'open';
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
    WHERE p.id = v_product_id AND pv.id = v_variant_id AND p.brand_id = p_brand_id AND p.is_archived = false AND pv.is_active = true;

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

  -- Server-verified 8+1 Loyalty Milestone (8 earn orders in cycle -> 9th free)
  SELECT COUNT(*) INTO v_paid_orders_count
  FROM public.loyalty_ledger
  WHERE customer_id = p_customer_id AND entry_type = 'earn_order';

  v_is_loyalty_free := (v_paid_orders_count > 0 AND (v_paid_orders_count % 8 = 0) AND (
    SELECT COUNT(*) FROM public.loyalty_ledger WHERE customer_id = p_customer_id AND entry_type = 'redeem_ninth_free'
  ) < (v_paid_orders_count / 8));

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
  v_order_num := COALESCE(NULLIF(regexp_replace(v_brand_prefix, '[^A-Z0-9]', '', 'g'), ''), 'ORD') || '-' || nextval('public.order_number_seq')::text;

  -- IMPORTANT: Payment status ALWAYS starts as 'pending' unless total = 0 free reward!
  -- Online payment orders become 'paid' ONLY after verified webhook/server payment verification.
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
    'pending',
    p_idempotency_key
  ) RETURNING * INTO v_order;

  -- Insert order line items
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

  -- Append initial status history
  INSERT INTO public.order_status_history (
    order_id, brand_id, outlet_id, from_status, to_status, actor_type, note
  ) VALUES (
    v_order.id, p_brand_id, p_outlet_id, NULL, 'pending', 'system', 'Verified server checkout initialized'
  );

  -- Record offer redemption
  IF NOT v_is_loyalty_free AND p_offer_id IS NOT NULL AND v_discount_paise > 0 THEN
    INSERT INTO public.offer_redemptions (
      offer_id, order_id, brand_id, outlet_id, customer_id, discount_applied_paise
    ) VALUES (
      p_offer_id, v_order.id, p_brand_id, p_outlet_id, p_customer_id, v_discount_paise
    );
  END IF;

  -- Record loyalty entry
  INSERT INTO public.loyalty_ledger (customer_id, order_id, brand_id, entry_type)
  VALUES (
    p_customer_id, v_order.id, p_brand_id,
    CASE WHEN v_is_loyalty_free THEN 'redeem_ninth_free' ELSE 'earn_order' END
  );

  RETURN v_order;
END;
$$;

-- 5. Server-Only Payment Finalization RPC (called strictly by verified payment webhook / service_role)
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
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_tx public.payment_transactions;
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'service_role') THEN
    RAISE EXCEPTION 'Forbidden: only verified server webhook/service_role may finalize payments';
  END IF;

  IF NOT p_signature_verified THEN
    RAISE EXCEPTION 'Payment signature verification failed';
  END IF;

  -- Idempotency on webhook event ID
  SELECT * INTO v_tx FROM public.payment_transactions WHERE webhook_event_id = p_webhook_event_id;
  IF FOUND THEN
    RETURN v_tx;
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id;
  END IF;

  IF p_status = 'paid' AND p_amount_paise <> v_order.total_paise THEN
    RAISE EXCEPTION 'Payment amount mismatch (expected %, received %)', v_order.total_paise, p_amount_paise;
  END IF;

  INSERT INTO public.payment_transactions (
    order_id, brand_id, outlet_id, provider, provider_order_id, provider_payment_id,
    webhook_event_id, amount_paise, status, signature_verified
  ) VALUES (
    v_order.id, v_order.brand_id, v_order.outlet_id, p_provider, p_provider_order_id, p_provider_payment_id,
    p_webhook_event_id, p_amount_paise, p_status, true
  ) RETURNING * INTO v_tx;

  UPDATE public.orders
  SET payment_status = p_status,
      status = CASE
        WHEN p_status = 'paid' AND status = 'pending' THEN 'confirmed'::public.order_status
        WHEN p_status = 'failed' AND status = 'pending' THEN 'cancelled'::public.order_status
        ELSE status
      END
  WHERE id = v_order.id;

  INSERT INTO public.audit_logs (
    action, target_table, target_id, brand_id, outlet_id, new_data
  ) VALUES (
    'PAYMENT_WEBHOOK_VERIFIED', 'payment_transactions', v_tx.id::text, v_order.brand_id, v_order.outlet_id,
    jsonb_build_object('order_id', v_order.id, 'status', p_status, 'amount_paise', p_amount_paise)
  );

  RETURN v_tx;
END;
$$;

-- Restrict finalize_verified_payment strictly from client roles
REVOKE ALL ON FUNCTION public.finalize_verified_payment(UUID, public.payment_provider, TEXT, TEXT, TEXT, INTEGER, public.payment_status, BOOLEAN) FROM PUBLIC, anon, authenticated;
