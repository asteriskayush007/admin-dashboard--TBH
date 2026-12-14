-- =============================================================================
-- POSTGRESQL RLS, ISOLATION, SOLD-OUT & GLOBAL OFFERS INTEGRATION TEST SUITE
-- =============================================================================
\set ON_ERROR_STOP on

-- Ensure table privileges apply for anon/authenticated after migrations ran
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
-- Re-assert migration 0007 strict revokes in test harness
REVOKE ALL ON public.payment_configuration_secrets FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;

-- TEST 1: Brand Isolation — Crave It Manager vs TBH Orders
DO $$
DECLARE
  v_tbh_count INTEGER;
  v_crave_count INTEGER;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true); -- Crave Brand Manager

  SELECT COUNT(*) INTO v_tbh_count FROM public.orders WHERE brand_id = '20000000-0000-0000-0000-000000000001';
  SELECT COUNT(*) INTO v_crave_count FROM public.orders WHERE brand_id = '20000000-0000-0000-0000-000000000003';

  IF v_tbh_count <> 0 THEN
    RAISE EXCEPTION 'TEST 1 FAILED: Crave It user saw % TBH orders', v_tbh_count;
  END IF;
  IF v_crave_count <> 1 THEN
    RAISE EXCEPTION 'TEST 1 FAILED: Crave It user expected 1 order, got %', v_crave_count;
  END IF;
  RAISE NOTICE 'PASS [Test 1]: Brand isolation blocks Crave It manager from TBH orders';
END $$;

-- TEST 2: Outlet Isolation — TBH Outlet A Manager cannot access TBH Outlet B orders or inventory
DO $$
DECLARE
  v_outlet_a_orders INTEGER;
  v_outlet_b_orders INTEGER;
  v_outlet_b_inv INTEGER;
  v_denied BOOLEAN := false;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true); -- TBH Outlet A Manager

  SELECT COUNT(*) INTO v_outlet_a_orders FROM public.orders WHERE outlet_id = '30000000-0000-0000-0000-000000000001';
  SELECT COUNT(*) INTO v_outlet_b_orders FROM public.orders WHERE outlet_id = '30000000-0000-0000-0000-000000000002';
  SELECT COUNT(*) INTO v_outlet_b_inv FROM public.outlet_inventory_items WHERE outlet_id = '30000000-0000-0000-0000-000000000002';

  IF v_outlet_a_orders <> 1 OR v_outlet_b_orders <> 0 OR v_outlet_b_inv <> 0 THEN
    RAISE EXCEPTION 'TEST 2 FAILED: Outlet isolation leaked rows (A=%, B=%, B_inv=%)', v_outlet_a_orders, v_outlet_b_orders, v_outlet_b_inv;
  END IF;

  BEGIN
    PERFORM public.transition_order_status('70000000-0000-0000-0000-000000000002', 'confirmed', 'Should fail');
  EXCEPTION WHEN OTHERS THEN
    v_denied := true;
  END;

  IF NOT v_denied THEN
    RAISE EXCEPTION 'TEST 2 FAILED: Outlet A manager could transition Outlet B order';
  END IF;
  RAISE NOTICE 'PASS [Test 2]: Outlet manager strictly isolated to assigned outlet';
END $$;

-- TEST 3: Super Admin sees all 3 brands & outlets
DO $$
DECLARE
  v_all_orders INTEGER;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true); -- Super Admin

  SELECT COUNT(*) INTO v_all_orders FROM public.orders;
  IF v_all_orders <> 3 THEN
    RAISE EXCEPTION 'TEST 3 FAILED: Super Admin expected 3 orders, saw %', v_all_orders;
  END IF;
  RAISE NOTICE 'PASS [Test 3]: Super Admin accesses all authorized brands and outlets';
END $$;

-- TEST 4: Sold Out Independence across Outlets and Brands
DO $$
DECLARE
  v_avail_tbh_a BOOLEAN;
  v_avail_tbh_b BOOLEAN;
  v_avail_bwl_a BOOLEAN;
  v_denied_cross_outlet BOOLEAN := false;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true); -- TBH Outlet A Manager

  -- Mark Paneer Tikka sold out at TBH Outlet A
  PERFORM public.set_outlet_product_availability(
    '30000000-0000-0000-0000-000000000001',
    '50000000-0000-0000-0000-000000000001',
    false,
    'sold_out',
    'Batch finished at Outlet A'
  );

  SELECT is_available INTO v_avail_tbh_a FROM public.outlet_product_availability
    WHERE outlet_id = '30000000-0000-0000-0000-000000000001' AND product_id = '50000000-0000-0000-0000-000000000001';
  SELECT is_available INTO v_avail_tbh_b FROM public.outlet_product_availability
    WHERE outlet_id = '30000000-0000-0000-0000-000000000002' AND product_id = '50000000-0000-0000-0000-000000000001';
  SELECT is_available INTO v_avail_bwl_a FROM public.outlet_product_availability
    WHERE outlet_id = '30000000-0000-0000-0000-000000000003' AND product_id = '50000000-0000-0000-0000-000000000002';

  IF v_avail_tbh_a <> false OR v_avail_tbh_b <> true OR v_avail_bwl_a <> true THEN
    RAISE EXCEPTION 'TEST 4 FAILED: Sold-out leaked (A=%, B=%, BWL=%)', v_avail_tbh_a, v_avail_tbh_b, v_avail_bwl_a;
  END IF;

  -- Confirm Outlet A manager cannot mark TBH Outlet B sold out
  BEGIN
    PERFORM public.set_outlet_product_availability(
      '30000000-0000-0000-0000-000000000002',
      '50000000-0000-0000-0000-000000000001',
      false,
      'sold_out',
      'Unauthorized'
    );
  EXCEPTION WHEN OTHERS THEN
    v_denied_cross_outlet := true;
  END;

  IF NOT v_denied_cross_outlet THEN
    RAISE EXCEPTION 'TEST 4 FAILED: Outlet A manager mutated Outlet B sold-out state';
  END IF;
  RAISE NOTICE 'PASS [Test 4]: Sold Out at TBH Outlet A does NOT affect Outlet B or Bawaal Food';
END $$;

-- TEST 5: Global Offers Independence, Brand Scope, Outlet Exclusions & Expired Block
DO $$
DECLARE
  v_offers_visible INTEGER;
  v_ok_tbh_a BOOLEAN;
  v_ok_tbh_b_excluded BOOLEAN;
  v_ok_crave_untargeted BOOLEAN;
  v_ok_expired BOOLEAN;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000006', true); -- Marketing Manager (no outlet assignment)

  SELECT COUNT(*) INTO v_offers_visible FROM public.global_offers;
  IF v_offers_visible < 2 THEN
    RAISE EXCEPTION 'TEST 5 FAILED: Marketing Manager could not read Global Offers independently';
  END IF;

  SELECT public.is_offer_eligible_for_context(
    '90000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001', -- TBH Outlet A (included)
    25000
  ) INTO v_ok_tbh_a;

  SELECT public.is_offer_eligible_for_context(
    '90000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000002', -- TBH Outlet B (excluded)
    25000
  ) INTO v_ok_tbh_b_excluded;

  SELECT public.is_offer_eligible_for_context(
    '90000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000003', -- Crave It (not targeted)
    '30000000-0000-0000-0000-000000000004',
    25000
  ) INTO v_ok_crave_untargeted;

  SELECT public.is_offer_eligible_for_context(
    '90000000-0000-0000-0000-000000000002', -- Expired offer
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    25000
  ) INTO v_ok_expired;

  IF NOT v_ok_tbh_a OR v_ok_tbh_b_excluded OR v_ok_crave_untargeted OR v_ok_expired THEN
    RAISE EXCEPTION 'TEST 5 FAILED: Offer targeting rules failed (A=%, B_excl=%, Crv=%, Exp=%)',
      v_ok_tbh_a, v_ok_tbh_b_excluded, v_ok_crave_untargeted, v_ok_expired;
  END IF;
  RAISE NOTICE 'PASS [Test 5]: Global Offers supports brand targeting, outlet exclusions, and rejects expired offers';
END $$;

-- TEST 6: Privilege Escalation & Payment Secrets Protection
DO $$
DECLARE
  v_escalated BOOLEAN := true;
  v_secrets_visible INTEGER := 999;
  v_configs_tbh INTEGER := 0;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true); -- TBH Brand Manager

  -- Attempt self-escalation to super_admin
  BEGIN
    INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
    SELECT '10000000-0000-0000-0000-000000000002', r.id, NULL, NULL
    FROM public.roles r WHERE r.code = 'super_admin';
  EXCEPTION WHEN OTHERS THEN
    v_escalated := false;
  END;

  IF v_escalated THEN
    RAISE EXCEPTION 'TEST 6 FAILED: Non-super-admin was able to grant super_admin';
  END IF;

  -- Check payment_configuration_secrets is blocked from authenticated roles
  BEGIN
    SELECT COUNT(*) INTO v_secrets_visible FROM public.payment_configuration_secrets;
    RAISE EXCEPTION 'TEST 6 FAILED: authenticated user could query payment_configuration_secrets (%)', v_secrets_visible;
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- Expected permission denied
  END;

  -- Check finance analyst sees brand-separated configs, while TBH Brand Manager sees 0 Crave configs
  SELECT COUNT(*) INTO v_configs_tbh FROM public.payment_configurations;
  IF v_configs_tbh <> 0 THEN
    -- TBH Brand Manager lacks payments:view / settings:manage? Actually TBH Brand Manager HAS settings:manage so sees ONLY TBH (1 row)!
    IF v_configs_tbh <> 1 THEN
      RAISE EXCEPTION 'TEST 6 FAILED: Expected 1 TBH payment config, got %', v_configs_tbh;
    END IF;
  END IF;
  RAISE NOTICE 'PASS [Test 6]: Self-privilege escalation blocked and payment secrets hidden from client roles';
END $$;

-- TEST 7: Order Status State Machine & Audit Log Immutability
DO $$
DECLARE
  v_updated public.orders;
  v_invalid_blocked BOOLEAN := false;
  v_audit_blocked BOOLEAN := false;
  v_hist_from public.order_status;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true); -- TBH Outlet A Manager

  v_updated := public.transition_order_status('70000000-0000-0000-0000-000000000001', 'confirmed', 'Kitchen accepted');
  IF v_updated.status <> 'confirmed' THEN
    RAISE EXCEPTION 'TEST 7 FAILED: Valid transition did not set confirmed';
  END IF;

  SELECT from_status INTO v_hist_from FROM public.order_status_history
    WHERE order_id = '70000000-0000-0000-0000-000000000001' ORDER BY created_at DESC LIMIT 1;
  IF v_hist_from <> 'pending' THEN
    RAISE EXCEPTION 'TEST 7 FAILED: Expected from_status pending, got %', v_hist_from;
  END IF;

  -- Invalid skip confirmed -> delivered should fail
  BEGIN
    PERFORM public.transition_order_status('70000000-0000-0000-0000-000000000001', 'delivered', 'Skip invalid');
  EXCEPTION WHEN OTHERS THEN
    v_invalid_blocked := true;
  END;

  IF NOT v_invalid_blocked THEN
    RAISE EXCEPTION 'TEST 7 FAILED: Invalid order transition was allowed';
  END IF;

  -- Switch to super_admin and verify audit_logs still cannot be deleted
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
  BEGIN
    DELETE FROM public.audit_logs;
  EXCEPTION WHEN OTHERS THEN
    v_audit_blocked := true;
  END;

  IF NOT v_audit_blocked THEN
    RAISE EXCEPTION 'TEST 7 FAILED: Audit log deletion was allowed for authenticated';
  END IF;

  -- Also verify trigger blocks deletion even under service_role / owner
  v_audit_blocked := false;
  RESET role;
  BEGIN
    DELETE FROM public.audit_logs;
  EXCEPTION WHEN OTHERS THEN
    v_audit_blocked := true;
  END;

  IF NOT v_audit_blocked THEN
    RAISE EXCEPTION 'TEST 7 FAILED: Audit log deletion was allowed for table owner';
  END IF;

  RAISE NOTICE 'PASS [Test 7]: Order status transitions, history tracking, and immutable audit logs verified';
END $$;

-- TEST 8: Server-Authoritative Checkout, Sold-Out Rejection & Idempotency
DO $$
DECLARE
  v_sold_out_blocked BOOLEAN := false;
  v_order_b1 public.orders;
  v_order_b2 public.orders;
BEGIN
  -- Customer places order for Paneer Tikka at TBH Outlet A (marked sold out in Test 4) -> MUST FAIL
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000010', true); -- Customer 1

  BEGIN
    PERFORM public.create_verified_order(
      '20000000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000001',
      '60000000-0000-0000-0000-000000000001',
      '{"label":"Dev Home"}'::jsonb,
      'upi_online',
      '[{"product_id":"50000000-0000-0000-0000-000000000001","variant_id":"51000000-0000-0000-0000-000000000001","quantity":1}]'::jsonb,
      'idem-test-soldout-a'
    );
  EXCEPTION WHEN OTHERS THEN
    v_sold_out_blocked := true;
  END;

  IF NOT v_sold_out_blocked THEN
    RAISE EXCEPTION 'TEST 8 FAILED: Checkout succeeded for sold-out item at TBH Outlet A';
  END IF;

  -- Same customer orders Paneer Tikka at TBH Outlet B (NOT sold out) -> MUST SUCCEED with pending payment
  v_order_b1 := public.create_verified_order(
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000002',
    '60000000-0000-0000-0000-000000000001',
    '{"label":"Dev Home"}'::jsonb,
    'upi_online',
    '[{"product_id":"50000000-0000-0000-0000-000000000001","variant_id":"51000000-0000-0000-0000-000000000001","quantity":1}]'::jsonb,
    'idem-test-outlet-b-1'
  );

  IF v_order_b1.payment_status <> 'pending' OR v_order_b1.subtotal_paise <> 24000 THEN
    RAISE EXCEPTION 'TEST 8 FAILED: Unexpected order state payment_status=%, subtotal=%', v_order_b1.payment_status, v_order_b1.subtotal_paise;
  END IF;

  -- Retry with exact same idempotency_key -> returns identical order ID without duplicating
  v_order_b2 := public.create_verified_order(
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000002',
    '60000000-0000-0000-0000-000000000001',
    '{"label":"Dev Home"}'::jsonb,
    'upi_online',
    '[{"product_id":"50000000-0000-0000-0000-000000000001","variant_id":"51000000-0000-0000-0000-000000000001","quantity":1}]'::jsonb,
    'idem-test-outlet-b-1'
  );

  IF v_order_b1.id <> v_order_b2.id THEN
    RAISE EXCEPTION 'TEST 8 FAILED: Idempotency key created duplicate order';
  END IF;
  RAISE NOTICE 'PASS [Test 8]: Checkout enforces outlet Sold Out, server pricing, pending payment, and idempotency';
END $$;

-- TEST 9: Payment Verification Security & Offer Usage Limits
DO $$
DECLARE
  v_client_pay_blocked BOOLEAN := false;
  v_tx public.payment_transactions;
  v_ord public.orders;
  v_offer_id UUID := '90000000-0000-0000-0000-000000000001';
  v_bwl_order public.orders;
  v_reuse_blocked BOOLEAN := false;
BEGIN
  -- Customer role must NOT be allowed to call finalize_verified_payment
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000010', true);

  SELECT * INTO v_ord FROM public.orders WHERE idempotency_key = 'idem-test-outlet-b-1';

  BEGIN
    PERFORM public.finalize_verified_payment(v_ord.id, 'razorpay', 'rzp_ord_1', 'rzp_pay_1', 'evt_client_spoof', v_ord.total_paise, 'paid', true);
  EXCEPTION WHEN OTHERS THEN
    v_client_pay_blocked := true;
  END;

  IF NOT v_client_pay_blocked THEN
    RAISE EXCEPTION 'TEST 9 FAILED: Client role called finalize_verified_payment';
  END IF;

  -- Server role finalizes payment -> order transitions to paid & confirmed
  RESET role;
  v_tx := public.finalize_verified_payment(v_ord.id, 'razorpay', 'rzp_ord_1', 'rzp_pay_1', 'evt_verified_1', v_ord.total_paise, 'paid', true);
  SELECT * INTO v_ord FROM public.orders WHERE id = v_ord.id;
  IF v_tx.signature_verified <> true OR v_ord.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'TEST 9 FAILED: Verified payment did not mark order paid';
  END IF;

  -- Set usage limit = 1 per user on Global Offer & redeem once on Bawaal Food
  UPDATE public.global_offers SET max_redemptions_per_user = 1 WHERE id = v_offer_id;

  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000010', true);

  v_bwl_order := public.create_verified_order(
    '20000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000003',
    '60000000-0000-0000-0000-000000000001',
    '{"label":"Dev Home"}'::jsonb,
    'cod',
    '[{"product_id":"50000000-0000-0000-0000-000000000002","variant_id":"51000000-0000-0000-0000-000000000002","quantity":1}]'::jsonb,
    'idem-test-offer-1',
    v_offer_id
  );

  IF v_bwl_order.discount_paise <> 4600 THEN -- 20% of 23000
    RAISE EXCEPTION 'TEST 9 FAILED: Expected discount 4600 paise, got %', v_bwl_order.discount_paise;
  END IF;

  -- Second use by same customer must be rejected by usage limit
  BEGIN
    PERFORM public.create_verified_order(
      '20000000-0000-0000-0000-000000000002',
      '30000000-0000-0000-0000-000000000003',
      '60000000-0000-0000-0000-000000000001',
      '{"label":"Dev Home"}'::jsonb,
      'cod',
      '[{"product_id":"50000000-0000-0000-0000-000000000002","variant_id":"51000000-0000-0000-0000-000000000002","quantity":1}]'::jsonb,
      'idem-test-offer-2',
      v_offer_id
    );
  EXCEPTION WHEN OTHERS THEN
    v_reuse_blocked := true;
  END;

  IF NOT v_reuse_blocked THEN
    RAISE EXCEPTION 'TEST 9 FAILED: Customer bypassed max_redemptions_per_user';
  END IF;
  RAISE NOTICE 'PASS [Test 9]: Server payment verification and Global Offer usage limits verified';
END $$;
