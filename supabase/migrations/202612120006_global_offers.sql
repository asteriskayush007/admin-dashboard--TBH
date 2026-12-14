-- Migration 0006: Independent Global Offers, Targeting (Brand, Outlet Include/Exclude, Product), and Redemptions

-- 20. Global Offers (independent of active outlet selection)
CREATE TABLE public.global_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  internal_code TEXT NOT NULL UNIQUE CHECK (internal_code ~ '^[A-Z0-9_-]+$'),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  offer_type public.offer_type NOT NULL DEFAULT 'promo_code',
  status public.offer_status NOT NULL DEFAULT 'draft',
  brand_scope_mode TEXT NOT NULL DEFAULT 'all' CHECK (brand_scope_mode IN ('all', 'specific')),
  outlet_scope_mode TEXT NOT NULL DEFAULT 'all_of_selected_brands' CHECK (outlet_scope_mode IN ('all_of_selected_brands', 'selected')),
  product_scope_mode TEXT NOT NULL DEFAULT 'all' CHECK (product_scope_mode IN ('all', 'categories', 'dishes')),
  discount_kind public.discount_kind NOT NULL,
  percentage_value NUMERIC(5, 2) CHECK (percentage_value IS NULL OR (percentage_value > 0 AND percentage_value <= 100)),
  flat_amount_paise INTEGER CHECK (flat_amount_paise IS NULL OR flat_amount_paise > 0),
  product_discount_paise INTEGER CHECK (product_discount_paise IS NULL OR product_discount_paise > 0),
  bogo_buy_qty INTEGER CHECK (bogo_buy_qty IS NULL OR bogo_buy_qty >= 1),
  bogo_get_qty INTEGER CHECK (bogo_get_qty IS NULL OR bogo_get_qty >= 1),
  min_order_paise INTEGER NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  max_discount_cap_paise INTEGER CHECK (max_discount_cap_paise IS NULL OR max_discount_cap_paise >= 0),
  allow_stacking BOOLEAN NOT NULL DEFAULT false,
  stacking_group TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  start_time TIME NOT NULL DEFAULT '00:00:00',
  end_time TIME NOT NULL DEFAULT '23:59:59',
  days_of_week TEXT[] NOT NULL DEFAULT ARRAY['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date >= start_date),
  CHECK (end_time > start_time)
);

CREATE INDEX idx_global_offers_status_dates ON public.global_offers(status, start_date, end_date);

CREATE TRIGGER trg_global_offers_updated_at
  BEFORE UPDATE ON public.global_offers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Attach deferred FK from orders.applied_offer_id -> global_offers(id)
ALTER TABLE public.orders
  ADD CONSTRAINT fk_orders_applied_offer
  FOREIGN KEY (applied_offer_id) REFERENCES public.global_offers(id) ON DELETE SET NULL;

-- 21. Offer Brand Targeting
CREATE TABLE public.offer_brand_targets (
  offer_id UUID NOT NULL REFERENCES public.global_offers(id) ON DELETE CASCADE,
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  PRIMARY KEY (offer_id, brand_id)
);

-- 22. Offer Outlet Targeting (supports both 'include' and outlet-specific 'exclude')
CREATE TABLE public.offer_outlet_targets (
  offer_id UUID NOT NULL REFERENCES public.global_offers(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  target_mode public.offer_target_mode NOT NULL DEFAULT 'include',
  PRIMARY KEY (offer_id, outlet_id),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE,
  FOREIGN KEY (offer_id, brand_id) REFERENCES public.offer_brand_targets(offer_id, brand_id) ON DELETE CASCADE
);

-- 23. Offer Product / Category Targeting (composite FK enforces product/category belongs to targeted brand)
CREATE TABLE public.offer_product_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id UUID NOT NULL REFERENCES public.global_offers(id) ON DELETE CASCADE,
  brand_id UUID NOT NULL,
  category_id UUID,
  product_id UUID,
  CHECK ((category_id IS NOT NULL AND product_id IS NULL) OR (category_id IS NULL AND product_id IS NOT NULL)),
  FOREIGN KEY (offer_id, brand_id) REFERENCES public.offer_brand_targets(offer_id, brand_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id, brand_id) REFERENCES public.categories(id, brand_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id, brand_id) REFERENCES public.products(id, brand_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX uq_offer_category_target ON public.offer_product_targets(offer_id, category_id) WHERE category_id IS NOT NULL;
CREATE UNIQUE INDEX uq_offer_product_target ON public.offer_product_targets(offer_id, product_id) WHERE product_id IS NOT NULL;

-- 24. Offer Redemptions
CREATE TABLE public.offer_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id UUID NOT NULL REFERENCES public.global_offers(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL UNIQUE,
  brand_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  discount_applied_paise INTEGER NOT NULL CHECK (discount_applied_paise >= 0),
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (order_id, brand_id, outlet_id) REFERENCES public.orders(id, brand_id, outlet_id) ON DELETE CASCADE
);

CREATE INDEX idx_offer_redemptions_offer ON public.offer_redemptions(offer_id, redeemed_at DESC);
CREATE INDEX idx_offer_redemptions_customer ON public.offer_redemptions(customer_id, offer_id);
