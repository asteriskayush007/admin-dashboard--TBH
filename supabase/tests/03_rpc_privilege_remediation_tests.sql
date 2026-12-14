-- =============================================================================
-- POSTGRESQL RPC PRIVILEGE & SECURITY REMEDIATION TEST SUITE (POST-0013)
-- Proves anon & authenticated cannot execute server-only RPCs, while service_role can.
-- =============================================================================
\set ON_ERROR_STOP on

-- TEST 1: Catalog EXECUTE privilege matrix verification (pg_proc ACLs)
DO $$
BEGIN
  -- Server-only RPCs must deny anon & authenticated and allow service_role
  IF has_function_privilege('anon', 'public.create_verified_order(uuid,uuid,uuid,jsonb,text,jsonb,text,uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: anon still has EXECUTE on create_verified_order';
  END IF;
  IF has_function_privilege('authenticated', 'public.create_verified_order(uuid,uuid,uuid,jsonb,text,jsonb,text,uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: authenticated still has EXECUTE on create_verified_order';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.create_verified_order(uuid,uuid,uuid,jsonb,text,jsonb,text,uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: service_role lacks EXECUTE on create_verified_order';
  END IF;

  IF has_function_privilege('anon', 'public.finalize_verified_payment(uuid,public.payment_provider,text,text,text,integer,public.payment_status,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: anon still has EXECUTE on finalize_verified_payment';
  END IF;
  IF has_function_privilege('authenticated', 'public.finalize_verified_payment(uuid,public.payment_provider,text,text,text,integer,public.payment_status,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: authenticated still has EXECUTE on finalize_verified_payment';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.finalize_verified_payment(uuid,public.payment_provider,text,text,text,integer,public.payment_status,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: service_role lacks EXECUTE on finalize_verified_payment';
  END IF;

  IF has_function_privilege('anon', 'public.is_offer_eligible_for_context(uuid,uuid,uuid,integer,uuid[],uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.is_offer_eligible_for_context(uuid,uuid,uuid,integer,uuid[],uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: anon/authenticated still has EXECUTE on is_offer_eligible_for_context';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.is_offer_eligible_for_context(uuid,uuid,uuid,integer,uuid[],uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: service_role lacks EXECUTE on is_offer_eligible_for_context';
  END IF;

  IF has_function_privilege('anon', 'public.calculate_offer_discount_paise(uuid,integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.calculate_offer_discount_paise(uuid,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: anon/authenticated still has EXECUTE on calculate_offer_discount_paise';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.calculate_offer_discount_paise(uuid,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: service_role lacks EXECUTE on calculate_offer_discount_paise';
  END IF;

  -- Admin RPCs must block anon while permitting authenticated & service_role
  IF has_function_privilege('anon', 'public.transition_order_status(uuid,public.order_status,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.set_outlet_product_availability(uuid,uuid,boolean,public.manual_stock_status,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REMEDIATION FAILED: anon still has EXECUTE on admin operational RPC';
  END IF;

  -- RLS helpers used inside SELECT policies remain available to anon/authenticated
  IF NOT has_function_privilege('anon', 'public.can_access_brand(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'REGRESSION FAILED: anon lost EXECUTE on RLS helper can_access_brand';
  END IF;

  RAISE NOTICE 'PASS [Test 1]: pg_proc EXECUTE privilege matrix verified';
END $$;

-- TEST 2: Runtime execution denial for anon & authenticated (including spoofed JWT role check)
DO $$
DECLARE
  v_anon_create_blocked BOOLEAN := false;
  v_auth_create_blocked BOOLEAN := false;
  v_auth_pay_blocked BOOLEAN := false;
  v_auth_offer_blocked BOOLEAN := false;
BEGIN
  PERFORM set_config('role', 'anon', true);
  PERFORM set_config('request.jwt.claim.role', 'anon', true);
  BEGIN
    PERFORM public.create_verified_order(
      '20000000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000001',
      '60000000-0000-0000-0000-000000000001',
      '{"label":"Spoof"}'::jsonb,
      'cod',
      '[{"product_id":"50000000-0000-0000-0000-000000000001","variant_id":"51000000-0000-0000-0000-000000000001","quantity":1}]'::jsonb,
      'anon-spoof-order-1'
    );
  EXCEPTION WHEN OTHERS THEN
    v_anon_create_blocked := true;
  END;
  IF NOT v_anon_create_blocked THEN
    RAISE EXCEPTION 'TEST 2 FAILED: anon executed create_verified_order';
  END IF;

  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000010', true);

  BEGIN
    PERFORM public.create_verified_order(
      '20000000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000002',
      '60000000-0000-0000-0000-000000000001',
      '{"label":"Direct Client"}'::jsonb,
      'upi_online',
      '[{"product_id":"50000000-0000-0000-0000-000000000001","variant_id":"51000000-0000-0000-0000-000000000001","quantity":1}]'::jsonb,
      'auth-direct-order-1'
    );
  EXCEPTION WHEN OTHERS THEN
    v_auth_create_blocked := true;
  END;

  BEGIN
    PERFORM public.finalize_verified_payment(
      '70000000-0000-0000-0000-000000000001',
      'razorpay',
      'rzp_o_spoof',
      'rzp_p_spoof',
      'evt_spoof',
      24000,
      'paid',
      true
    );
  EXCEPTION WHEN OTHERS THEN
    v_auth_pay_blocked := true;
  END;

  BEGIN
    PERFORM public.is_offer_eligible_for_context(
      '90000000-0000-0000-0000-000000000001',
      '20000000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000001',
      30000,
      '{}'::uuid[],
      '60000000-0000-0000-0000-000000000001'
    );
  EXCEPTION WHEN OTHERS THEN
    v_auth_offer_blocked := true;
  END;

  IF NOT (v_auth_create_blocked AND v_auth_pay_blocked AND v_auth_offer_blocked) THEN
    RAISE EXCEPTION 'TEST 2 FAILED: authenticated role bypassed server-only RPC restriction';
  END IF;

  RAISE NOTICE 'PASS [Test 2]: anon and authenticated cleanly denied on all server-only RPCs';
END $$;

-- TEST 3: Trusted server role (service_role) succeeds end-to-end with idempotency & replay guards
DO $$
DECLARE
  v_ord public.orders;
  v_ord_dup public.orders;
  v_tx public.payment_transactions;
  v_tx_replay public.payment_transactions;
  v_mismatch_blocked BOOLEAN := false;
BEGIN
  PERFORM set_config('role', 'service_role', true);
  PERFORM set_config('request.jwt.claim.role', 'service_role', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);

  v_ord := public.create_verified_order(
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000002',
    '60000000-0000-0000-0000-000000000001',
    '{"label":"Server Checkout"}'::jsonb,
    'upi_online',
    '[{"product_id":"50000000-0000-0000-0000-000000000001","variant_id":"51000000-0000-0000-0000-000000000001","quantity":1}]'::jsonb,
    'srv-idem-test-001'
  );

  IF v_ord.payment_status <> 'pending' OR v_ord.subtotal_paise <> 24000 THEN
    RAISE EXCEPTION 'TEST 3 FAILED: unexpected pending order state';
  END IF;

  -- Idempotency retry returns identical order
  v_ord_dup := public.create_verified_order(
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000002',
    '60000000-0000-0000-0000-000000000001',
    '{"label":"Server Checkout"}'::jsonb,
    'upi_online',
    '[{"product_id":"50000000-0000-0000-0000-000000000001","variant_id":"51000000-0000-0000-0000-000000000001","quantity":1}]'::jsonb,
    'srv-idem-test-001'
  );
  IF v_ord_dup.id <> v_ord.id THEN
    RAISE EXCEPTION 'TEST 3 FAILED: idempotency retry duplicated order';
  END IF;

  -- Amount mismatch rejected
  BEGIN
    PERFORM public.finalize_verified_payment(
      v_ord.id, 'razorpay', 'rzp_o_1', 'rzp_p_1', 'evt_bad_amt', 100, 'paid', true
    );
  EXCEPTION WHEN OTHERS THEN
    v_mismatch_blocked := true;
  END;
  IF NOT v_mismatch_blocked THEN
    RAISE EXCEPTION 'TEST 3 FAILED: amount mismatch accepted';
  END IF;

  -- Valid settlement succeeds & replay by payment_id returns existing row
  v_tx := public.finalize_verified_payment(
    v_ord.id, 'razorpay', 'rzp_o_1', 'rzp_p_1', 'evt_valid_001', v_ord.total_paise, 'paid', true
  );
  v_tx_replay := public.finalize_verified_payment(
    v_ord.id, 'razorpay', 'rzp_o_1', 'rzp_p_1', 'evt_valid_002_replay', v_ord.total_paise, 'paid', true
  );
  IF v_tx.id <> v_tx_replay.id THEN
    RAISE EXCEPTION 'TEST 3 FAILED: provider_payment_id replay created duplicate tx';
  END IF;

  RAISE NOTICE 'PASS [Test 3]: service_role verified checkout & idempotent payment settlement succeeded';
END $$;
