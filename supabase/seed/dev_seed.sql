-- =============================================================================
-- DEVELOPMENT SEED ONLY — DO NOT RUN IN PRODUCTION
-- All identifiers, emails, and outlet records are synthetic dev test fixtures.
-- =============================================================================

-- 1. Seed Test Auth Users in auth.users (only safe for local Supabase / Postgres test cluster)
INSERT INTO auth.users (id, email) VALUES
  ('10000000-0000-0000-0000-000000000001', 'dev-super-admin@example.invalid'),
  ('10000000-0000-0000-0000-000000000002', 'dev-tbh-brand@example.invalid'),
  ('10000000-0000-0000-0000-000000000003', 'dev-crave-brand@example.invalid'),
  ('10000000-0000-0000-0000-000000000004', 'dev-tbh-outlet-a@example.invalid'),
  ('10000000-0000-0000-0000-000000000005', 'dev-finance@example.invalid'),
  ('10000000-0000-0000-0000-000000000006', 'dev-marketing@example.invalid'),
  ('10000000-0000-0000-0000-000000000010', 'dev-customer-1@example.invalid')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_profiles (id, email, full_name) VALUES
  ('10000000-0000-0000-0000-000000000001', 'dev-super-admin@example.invalid', 'Dev Super Admin'),
  ('10000000-0000-0000-0000-000000000002', 'dev-tbh-brand@example.invalid', 'Dev TBH Brand Manager'),
  ('10000000-0000-0000-0000-000000000003', 'dev-crave-brand@example.invalid', 'Dev Crave Brand Manager'),
  ('10000000-0000-0000-0000-000000000004', 'dev-tbh-outlet-a@example.invalid', 'Dev TBH Outlet A Manager'),
  ('10000000-0000-0000-0000-000000000005', 'dev-finance@example.invalid', 'Dev Finance Analyst'),
  ('10000000-0000-0000-0000-000000000006', 'dev-marketing@example.invalid', 'Dev Marketing Manager'),
  ('10000000-0000-0000-0000-000000000010', 'dev-customer-1@example.invalid', 'Dev Customer One')
ON CONFLICT (id) DO NOTHING;

-- 2. Brands (3 canonical brands)
INSERT INTO public.brands (id, slug, name, short_name, tagline, accent_hex) VALUES
  ('20000000-0000-0000-0000-000000000001', 'tbh', 'TBH – The Biryani Heritage', 'TBH', 'Royal Awadhi & Dum Pukht Delicacies', '#DB2777'),
  ('20000000-0000-0000-0000-000000000002', 'bawaal', 'The Bawaal Food', 'The Bawaal Food', 'Khane Mein Bawaal, Taste Mein Kamaal!', '#EA580C'),
  ('20000000-0000-0000-0000-000000000003', 'crave-it', 'Crave It', 'Crave It', 'Bhookh lagi hai? Crave It ho jayega.', '#E11D48')
ON CONFLICT (id) DO NOTHING;

-- 3. Development Test Outlets (synthetic DEV identifiers only)
INSERT INTO public.outlets (id, brand_id, code, name, zone, city, pincode, operational_status) VALUES
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'DEV-TBH-A', 'Dev TBH Outlet A', 'Dev Zone A', 'Dev City', '000001', 'open'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'DEV-TBH-B', 'Dev TBH Outlet B', 'Dev Zone B', 'Dev City', '000002', 'open'),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'DEV-BWL-A', 'Dev Bawaal Outlet A', 'Dev Zone C', 'Dev City', '000003', 'open'),
  ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000003', 'DEV-CRV-A', 'Dev Crave It Outlet A', 'Dev Zone D', 'Dev City', '000004', 'open')
ON CONFLICT (id) DO NOTHING;

-- 4. RBAC Assignments
INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
SELECT '10000000-0000-0000-0000-000000000001', r.id, NULL, NULL
FROM public.roles r WHERE r.code = 'super_admin'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
SELECT '10000000-0000-0000-0000-000000000002', r.id, '20000000-0000-0000-0000-000000000001', NULL
FROM public.roles r WHERE r.code = 'brand_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
SELECT '10000000-0000-0000-0000-000000000003', r.id, '20000000-0000-0000-0000-000000000003', NULL
FROM public.roles r WHERE r.code = 'brand_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
SELECT '10000000-0000-0000-0000-000000000004', r.id, '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001'
FROM public.roles r WHERE r.code = 'outlet_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
SELECT '10000000-0000-0000-0000-000000000005', r.id, NULL, NULL
FROM public.roles r WHERE r.code = 'finance_analyst'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_assignments (user_id, role_id, brand_id, outlet_id)
SELECT '10000000-0000-0000-0000-000000000006', r.id, NULL, NULL
FROM public.roles r WHERE r.code = 'marketing_manager'
ON CONFLICT DO NOTHING;

-- 5. Categories & Products (including Paneer Tikka per brand for Sold Out independence tests)
INSERT INTO public.categories (id, brand_id, slug, name, sort_order) VALUES
  ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'starters', 'Starters & Kebabs', 1),
  ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'starters', 'Starters & Rolls', 1),
  ('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000003', 'starters', 'Crave Starters', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.products (id, brand_id, category_id, sku, name, is_veg) VALUES
  ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'DEV-TBH-PNR', 'Paneer Tikka', true),
  ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', 'DEV-BWL-PNR', 'Paneer Tikka', true),
  ('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', 'DEV-CRV-WRP', 'Crave Spicy Wrap', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.product_variants (id, product_id, brand_id, portion_key, label, price_paise, is_default) VALUES
  ('51000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'full', 'Full Plate', 24000, true),
  ('51000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'full', 'Full Plate', 23000, true),
  ('51000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000003', 'single', 'Regular', 19000, true)
ON CONFLICT (id) DO NOTHING;

-- Baseline availability rows (all Available initially)
INSERT INTO public.outlet_product_availability (outlet_id, product_id, brand_id, is_available, manual_status, reason) VALUES
  ('30000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', true, 'in_stock', 'Dev baseline'),
  ('30000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', true, 'in_stock', 'Dev baseline'),
  ('30000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', true, 'in_stock', 'Dev baseline')
ON CONFLICT (outlet_id, product_id) DO NOTHING;

-- 6. Outlet Inventory Items (strictly outlet-isolated)
INSERT INTO public.outlet_inventory_items (id, brand_id, outlet_id, sku, name, current_qty, reorder_threshold) VALUES
  ('55000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'ING-PNR-A', 'Paneer Block (Dev Outlet A)', 12.0, 5.0),
  ('55000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 'ING-PNR-B', 'Paneer Block (Dev Outlet B)', 15.0, 5.0)
ON CONFLICT (id) DO NOTHING;

-- 7. Dev Customer & Orders across Brands & Outlets
INSERT INTO public.customers (id, auth_user_id, full_name, phone, email) VALUES
  ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000010', 'Dev Customer One', '+910000000010', 'dev-customer-1@example.invalid')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.orders (
  id, order_number, brand_id, outlet_id, customer_id,
  address_snapshot, subtotal_paise, total_paise, payment_method, payment_status, status
) VALUES
  ('70000000-0000-0000-0000-000000000001', 'DEV-TBH-1001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '{"label":"Dev Home"}'::jsonb, 24000, 25200, 'upi_online', 'paid', 'pending'),
  ('70000000-0000-0000-0000-000000000002', 'DEV-TBH-1002', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', '{"label":"Dev Office"}'::jsonb, 48000, 50400, 'cod', 'pending', 'pending'),
  ('70000000-0000-0000-0000-000000000003', 'DEV-CRV-2001', '20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000004', '60000000-0000-0000-0000-000000000001', '{"label":"Dev Home"}'::jsonb, 19000, 19950, 'upi_online', 'paid', 'preparing')
ON CONFLICT (id) DO NOTHING;

-- 8. Brand-Separated Payment Configs + Server-Only Secret References (synthetic test placeholders)
INSERT INTO public.payment_configurations (id, brand_id, provider, public_key_id, is_live_mode, is_active) VALUES
  ('80000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'razorpay', 'rzp_test_tbh_placeholder', false, true),
  ('80000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', 'razorpay', 'rzp_test_crave_placeholder', false, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.payment_configuration_secrets (payment_config_id, brand_id, vault_secret_name, webhook_secret_hash) VALUES
  ('80000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'VAULT_REF_DEV_TBH_SECRET', 'sha256_placeholder_tbh'),
  ('80000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', 'VAULT_REF_DEV_CRAVE_SECRET', 'sha256_placeholder_crv')
ON CONFLICT (payment_config_id) DO NOTHING;

-- 9. Global Offers (active cross-brand with exclusion + expired offer)
INSERT INTO public.global_offers (
  id, internal_code, name, offer_type, status,
  brand_scope_mode, outlet_scope_mode, product_scope_mode,
  discount_kind, percentage_value, min_order_paise, max_discount_cap_paise,
  start_date, end_date
) VALUES
  ('90000000-0000-0000-0000-000000000001', 'DEV_ALL_20', 'Dev Cross-Brand 20% Off (Outlet B Excluded)', 'promo_code', 'active', 'specific', 'all_of_selected_brands', 'all', 'percentage', 20, 15000, 10000, CURRENT_DATE - INTERVAL '2 days', CURRENT_DATE + INTERVAL '30 days'),
  ('90000000-0000-0000-0000-000000000002', 'DEV_EXPIRED_10', 'Dev Expired Offer', 'promo_code', 'expired', 'all', 'all_of_selected_brands', 'all', 'flat', NULL, 10000, 5000, CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '5 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.offer_brand_targets (offer_id, brand_id) VALUES
  ('90000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001'),
  ('90000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002')
ON CONFLICT DO NOTHING;

INSERT INTO public.offer_outlet_targets (offer_id, outlet_id, brand_id, target_mode) VALUES
  ('90000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'exclude')
ON CONFLICT DO NOTHING;
