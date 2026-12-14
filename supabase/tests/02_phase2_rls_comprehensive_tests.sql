-- =============================================================================
-- PHASE 2 COMPREHENSIVE POSTGRESQL RLS, BRAND/OUTLET/CUSTOMER ISOLATION SUITE
-- Tests migrations 0001-0012 across all 6 canonical roles + Brand Cross-Isolation
-- =============================================================================
\set ON_ERROR_STOP on

-- Privilege hardening aligned with Supabase hosted defaults
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
REVOKE ALL ON public.payment_configuration_secrets FROM anon, authenticated;
REVOKE ALL ON public.payment_webhook_events FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;

-- Seed additional Phase 2 synthetic test personas, Bawaal private order, favorites & printer job
INSERT INTO auth.users (id, email) VALUES
  ('10000000-0000-0000-0000-000000000007', 'dev-bawaal-admin@example.invalid'),
  ('10000000-0000-0000-0000-000000000008', 'dev-tbh-kitchen@example.invalid'),
  ('10000000-0000-0000-0000-000000000009', 'dev-offer-manager@example.invalid'),
  ('10000000-0000-0000-0000-000000000011', 'dev-customer-2@example.invalid')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_profiles (id, email, full_name) VALUES
  ('10000000-0000-0000-0000-000000000007', 'dev-bawaal-admin@example.invalid', 'Dev Bawaal Brand Admin'),
  ('10000000-0000-0000-0000-000000000008', 'dev-tbh-kitchen@example.invalid', 'Dev TBH Kitchen Staff'),
  ('10000000-0000-0000-0000-000000000009', 'dev-offer-manager@example.invalid', 'Dev Offer Manager'),
  ('10000000-0000-0000-0000-000000000011', 'dev-customer-2@example.invalid', 'Dev Customer Two')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
SELECT '10000000-0000-0000-0000-000000000007', r.id, '20000000-0000-0000-0000-000000000002', NULL
FROM public.roles r WHERE r.code = 'brand_admin'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
SELECT '10000000-0000-0000-0000-000000000008', r.id, '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001'
FROM public.roles r WHERE r.code = 'kitchen_staff'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
SELECT '10000000-0000-0000-0000-000000000009', r.id, NULL, NULL
FROM public.roles r WHERE r.code = 'offer_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.customers (id, auth_user_id, full_name, phone, email) VALUES
  ('60000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000011', 'Dev Customer Two', '+910000000011', 'dev-customer-2@example.invalid')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.customer_addresses (id, customer_id, label, recipient_name, recipient_phone, address_line, area, city, pincode) VALUES
  ('61000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'Home', 'Cust 1', '+910000000010', 'House 1', 'Gomti Nagar', 'Lucknow', '226010'),
  ('61000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000002', 'Home', 'Cust 2', '+910000000011', 'House 2', 'Alambagh', 'Lucknow', '226005')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.customer_favorites (customer_id, brand_id, product_id) VALUES
  ('60000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001'),
  ('60000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002')
ON CONFLICT DO NOTHING;

INSERT INTO public.orders (
  id, order_number, brand_id, outlet_id, customer_id,
  address_snapshot, subtotal_paise, total_paise, payment_method, payment_status, status
) VALUES
  ('70000000-0000-0000-0000-000000000004', 'DEV-BWL-3001', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', '60000000-0000-0000-0000-000000000002', '{"label":"Bawaal Home"}'::jsonb, 23000, 24150, 'cod', 'pending', 'confirmed')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.printer_jobs (id, order_id, brand_id, outlet_id, status, payload_snapshot) VALUES
  ('72000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'queued', '{"orderNumber":"DEV-TBH-1001"}'::jsonb),
  ('72000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', 'queued', '{"orderNumber":"DEV-BWL-3001"}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- R1: TBH Brand Admin cannot read Bawaal or Crave It private records
DO $$
DECLARE
  v_tbh_orders INT;
  v_bwl_orders INT;
  v_bwl_jobs INT;
  v_crv_configs INT;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true); -- TBH Brand Admin

  SELECT COUNT(*) INTO v_tbh_orders FROM public.orders WHERE brand_id = '20000000-0000-0000-0000-000000000001';
  SELECT COUNT(*) INTO v_bwl_orders FROM public.orders WHERE brand_id = '20000000-0000-0000-0000-000000000002';
  SELECT COUNT(*) INTO v_bwl_jobs FROM public.printer_jobs WHERE brand_id = '20000000-0000-0000-0000-000000000002';
  SELECT COUNT(*) INTO v_crv_configs FROM public.payment_configurations WHERE brand_id = '20000000-0000-0000-0000-000000000003';

  IF v_tbh_orders < 2 OR v_bwl_orders <> 0 OR v_bwl_jobs <> 0 OR v_crv_configs <> 0 THEN
    RAISE EXCEPTION 'R1 FAILED: TBH saw tbh=%, bwl_orders=%, bwl_jobs=%, crv_configs=%', v_tbh_orders, v_bwl_orders, v_bwl_jobs, v_crv_configs;
  END IF;
  RAISE NOTICE 'PASS [R1]: TBH cannot read Bawaal or Crave It private records';
END $$;

-- R2: Bawaal Brand Admin cannot read Crave It or TBH private records
DO $$
DECLARE
  v_bwl_orders INT;
  v_crv_orders INT;
  v_tbh_orders INT;
  v_crv_configs INT;
  v_cust1_seen INT;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000007', true); -- Bawaal Brand Admin

  SELECT COUNT(*) INTO v_bwl_orders FROM public.orders WHERE brand_id = '20000000-0000-0000-0000-000000000002';
  SELECT COUNT(*) INTO v_crv_orders FROM public.orders WHERE brand_id = '20000000-0000-0000-0000-000000000003';
  SELECT COUNT(*) INTO v_tbh_orders FROM public.orders WHERE brand_id = '20000000-0000-0000-0000-000000000001';
  SELECT COUNT(*) INTO v_crv_configs FROM public.payment_configurations WHERE brand_id = '20000000-0000-0000-0000-000000000003';
  -- Customer 1 only ordered at TBH & Crave It, never Bawaal!
  SELECT COUNT(*) INTO v_cust1_seen FROM public.customers WHERE id = '60000000-0000-0000-0000-000000000001';

  IF v_bwl_orders < 1 OR v_crv_orders <> 0 OR v_tbh_orders <> 0 OR v_crv_configs <> 0 OR v_cust1_seen <> 0 THEN
    RAISE EXCEPTION 'R2 FAILED: Bawaal saw bwl=%, crv=%, tbh=%, crv_cfg=%, tbh_cust=%', v_bwl_orders, v_crv_orders, v_tbh_orders, v_crv_configs, v_cust1_seen;
  END IF;
  RAISE NOTICE 'PASS [R2]: Bawaal cannot read Crave It or TBH private records (including non-Bawaal customers)';
END $$;

-- R3: Brand Admin write isolation (Crave It Admin cannot mutate TBH catalog or availability)
DO $$
DECLARE
  v_denied_product BOOLEAN := false;
  v_denied_avail BOOLEAN := false;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true); -- Crave It Brand Admin

  BEGIN
    INSERT INTO public.categories (brand_id, slug, name) VALUES ('20000000-0000-0000-0000-000000000001', 'rogue-cat', 'Rogue');
  EXCEPTION WHEN OTHERS THEN
    v_denied_product := true;
  END;

  BEGIN
    PERFORM public.set_outlet_product_availability('30000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', false, 'sold_out', 'Tamper');
  EXCEPTION WHEN OTHERS THEN
    v_denied_avail := true;
  END;

  IF NOT v_denied_product OR NOT v_denied_avail THEN
    RAISE EXCEPTION 'R3 FAILED: Crave Admin mutated TBH data (cat=%, avail=%)', v_denied_product, v_denied_avail;
  END IF;
  RAISE NOTICE 'PASS [R3]: Brand Admin strictly blocked from writing to other brands';
END $$;

-- R4: Outlet Manager & Kitchen Staff isolation (cannot access unauthorized outlets, Kitchen cannot edit catalog)
DO $$
DECLARE
  v_jobs_a INT;
  v_jobs_b INT;
  v_denied_menu BOOLEAN := false;
  v_sold_out_logged INT;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000008', true); -- TBH Kitchen Staff (Outlet A)

  SELECT COUNT(*) INTO v_jobs_a FROM public.printer_jobs WHERE outlet_id = '30000000-0000-0000-0000-000000000001';
  SELECT COUNT(*) INTO v_jobs_b FROM public.printer_jobs WHERE outlet_id = '30000000-0000-0000-0000-000000000002';

  -- Kitchen Staff CAN toggle Outlet A availability back in stock then Sold Out -> triggers sold_out_records audit rows
  PERFORM public.set_outlet_product_availability(
    '30000000-0000-0000-0000-000000000001',
    '50000000-0000-0000-0000-000000000001',
    true,
    'in_stock',
    'Morning batch ready'
  );
  PERFORM public.set_outlet_product_availability(
    '30000000-0000-0000-0000-000000000001',
    '50000000-0000-0000-0000-000000000001',
    false,
    'sold_out',
    'Oven batch empty at Outlet A'
  );
  SELECT COUNT(*) INTO v_sold_out_logged FROM public.sold_out_records WHERE outlet_id = '30000000-0000-0000-0000-000000000001' AND reason = 'Oven batch empty at Outlet A';

  -- Kitchen Staff CANNOT edit menu prices/products
  BEGIN
    UPDATE public.products SET name = 'Hacked Dish' WHERE id = '50000000-0000-0000-0000-000000000001';
    IF FOUND THEN v_denied_menu := false; ELSE v_denied_menu := true; END IF;
  EXCEPTION WHEN OTHERS THEN
    v_denied_menu := true;
  END;

  IF v_jobs_a <> 1 OR v_jobs_b <> 0 OR v_sold_out_logged < 1 OR NOT v_denied_menu THEN
    RAISE EXCEPTION 'R4 FAILED: Kitchen Staff scope failed (jobsA=%, jobsB=%, soldOutLog=%, deniedMenu=%)', v_jobs_a, v_jobs_b, v_sold_out_logged, v_denied_menu;
  END IF;
  RAISE NOTICE 'PASS [R4]: Kitchen Staff scoped strictly to Outlet A availability/printer; Outlet B & catalog edits denied';
END $$;

-- R5: Customer can access ONLY own records & cannot read secrets or escalate privileges
DO $$
DECLARE
  v_own_orders INT;
  v_other_orders INT;
  v_own_fav INT;
  v_other_fav INT;
  v_other_addr INT;
  v_denied_webhooks BOOLEAN := false;
  v_denied_escalation BOOLEAN := false;
  v_denied_active_flag BOOLEAN := false;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000010', true); -- Customer One

  SELECT COUNT(*) INTO v_own_orders FROM public.orders WHERE customer_id = '60000000-0000-0000-0000-000000000001';
  SELECT COUNT(*) INTO v_other_orders FROM public.orders WHERE customer_id = '60000000-0000-0000-0000-000000000002';
  SELECT COUNT(*) INTO v_own_fav FROM public.customer_favorites WHERE customer_id = '60000000-0000-0000-0000-000000000001';
  SELECT COUNT(*) INTO v_other_fav FROM public.customer_favorites WHERE customer_id = '60000000-0000-0000-0000-000000000002';
  SELECT COUNT(*) INTO v_other_addr FROM public.customer_addresses WHERE customer_id = '60000000-0000-0000-0000-000000000002';

  BEGIN
    PERFORM COUNT(*) FROM public.payment_webhook_events;
  EXCEPTION WHEN OTHERS THEN
    v_denied_webhooks := true;
  END;

  BEGIN
    INSERT INTO public.user_assignments (user_id, role_id)
    SELECT '10000000-0000-0000-0000-000000000010', id FROM public.roles WHERE code = 'super_admin';
  EXCEPTION WHEN OTHERS THEN
    v_denied_escalation := true;
  END;

  BEGIN
    UPDATE public.customers SET is_active = false WHERE id = '60000000-0000-0000-0000-000000000001';
  EXCEPTION WHEN OTHERS THEN
    v_denied_active_flag := true;
  END;

  IF v_own_orders < 3 OR v_other_orders <> 0 OR v_own_fav <> 1 OR v_other_fav <> 0 OR v_other_addr <> 0 OR NOT v_denied_webhooks OR NOT v_denied_escalation OR NOT v_denied_active_flag THEN
    RAISE EXCEPTION 'R5 FAILED: own=%, other=%, fav=%, otherFav=%, otherAddr=%, webhooks=%, esc=%, flag=%', v_own_orders, v_other_orders, v_own_fav, v_other_fav, v_other_addr, v_denied_webhooks, v_denied_escalation, v_denied_active_flag;
  END IF;
  RAISE NOTICE 'PASS [R5]: Customer isolated strictly to own orders/addresses/favorites; secrets & self-escalation blocked';
END $$;

-- R6: Super Admin accesses authorized platform-wide records across all 3 brands
DO $$
DECLARE
  v_all_orders INT;
  v_distinct_brands INT;
  v_all_customers INT;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true); -- Super Admin

  SELECT COUNT(*), COUNT(DISTINCT brand_id) INTO v_all_orders, v_distinct_brands FROM public.orders;
  SELECT COUNT(*) INTO v_all_customers FROM public.customers;

  IF v_distinct_brands <> 3 OR v_all_orders < 4 OR v_all_customers <> 2 THEN
    RAISE EXCEPTION 'R6 FAILED: Super Admin expected 3 brands, >=4 orders and 2 customers, got brands=% orders=% customers=%', v_distinct_brands, v_all_orders, v_all_customers;
  END IF;
  RAISE NOTICE 'PASS [R6]: Super Admin accesses all % brands (orders=%, customers=%)', v_distinct_brands, v_all_orders, v_all_customers;
END $$;

-- R7: Global Offers Manager (`offer_manager`) manages cross-brand offers independently without accessing private customer orders
DO $$
DECLARE
  v_new_offer_id UUID := '90000000-0000-0000-0000-000000000099';
  v_orders_visible INT;
  v_tx_visible INT;
BEGIN
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000009', true); -- Offer Manager

  INSERT INTO public.global_offers (
    id, internal_code, name, offer_type, status,
    brand_scope_mode, outlet_scope_mode, product_scope_mode,
    discount_kind, flat_amount_paise, min_order_paise, start_date, end_date
  ) VALUES (
    v_new_offer_id, 'DEV_OFFER_MGR', 'Offer Manager Cross Brand Deal', 'promo_code', 'active',
    'all', 'all_of_selected_brands', 'all',
    'flat', 5000, 20000, CURRENT_DATE, CURRENT_DATE + INTERVAL '10 days'
  );

  SELECT COUNT(*) INTO v_orders_visible FROM public.orders;
  SELECT COUNT(*) INTO v_tx_visible FROM public.payment_transactions;

  IF v_orders_visible <> 0 OR v_tx_visible <> 0 THEN
    RAISE EXCEPTION 'R7 FAILED: Offer Manager saw private orders=% or payments=%', v_orders_visible, v_tx_visible;
  END IF;
  RAISE NOTICE 'PASS [R7]: Global Offers Manager creates/manages offers independently while denied private orders & payments';
END $$;
