-- Migration 0010: Phase 2 Ecosystem Schema Extensions (Forward-Only, Non-Destructive)
-- Adds missing Phase 1 tables & columns supporting TBH Website, Express Printer Queue,
-- The Bawaal Food (BawaalFood4), Crave It, React Native App, and Admin Dashboard PWA.

-- 1. Non-destructive column upgrades to existing core tables
ALTER TABLE public.brands
  ADD COLUMN IF NOT EXISTS order_prefix TEXT,
  ADD COLUMN IF NOT EXISTS order_seq BIGINT NOT NULL DEFAULT 0 CHECK (order_seq >= 0),
  ADD COLUMN IF NOT EXISTS gst_rate_bps INTEGER NOT NULL DEFAULT 500 CHECK (gst_rate_bps >= 0 AND gst_rate_bps <= 2800),
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

UPDATE public.brands SET order_prefix = 'TBH' WHERE slug = 'tbh' AND order_prefix IS NULL;
UPDATE public.brands SET order_prefix = 'BWL' WHERE slug = 'bawaal' AND order_prefix IS NULL;
UPDATE public.brands SET order_prefix = 'CRV' WHERE slug = 'crave-it' AND order_prefix IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_brands_order_prefix
  ON public.brands(order_prefix)
  WHERE order_prefix IS NOT NULL;

ALTER TABLE public.outlets
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS supports_takeaway BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS supports_delivery BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS base_delivery_fee_paise INTEGER NOT NULL DEFAULT 3500 CHECK (base_delivery_fee_paise >= 0),
  ADD COLUMN IF NOT EXISTS free_delivery_above_paise INTEGER CHECK (free_delivery_above_paise IS NULL OR free_delivery_above_paise >= 0),
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.customer_addresses
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS order_token UUID NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS fulfillment_type TEXT NOT NULL DEFAULT 'delivery' CHECK (fulfillment_type IN ('takeaway', 'delivery')),
  ADD COLUMN IF NOT EXISTS takeaway_slot TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_order_token ON public.orders(order_token);

-- 2. Outlet Operating Hours (replaces hardcoded 6:00 AM - 11:30 PM client checks)
CREATE TABLE IF NOT EXISTS public.outlet_operating_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  open_time TIME NOT NULL,
  close_time TIME NOT NULL,
  is_closed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (close_time > open_time),
  UNIQUE (outlet_id, day_of_week),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE
);

CREATE TRIGGER trg_outlet_operating_hours_updated_at
  BEFORE UPDATE ON public.outlet_operating_hours
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Outlet Delivery Service Areas (replaces hardcoded RN deliveryZones array)
CREATE TABLE IF NOT EXISTS public.outlet_service_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  area_name TEXT NOT NULL,
  pincode TEXT NOT NULL DEFAULT '',
  delivery_fee_override_paise INTEGER CHECK (delivery_fee_override_paise IS NULL OR delivery_fee_override_paise >= 0),
  min_order_paise INTEGER NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  eta_min INTEGER NOT NULL DEFAULT 25 CHECK (eta_min > 0),
  eta_max INTEGER NOT NULL DEFAULT 35 CHECK (eta_max >= eta_min),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_outlet_service_areas_lookup
  ON public.outlet_service_areas(outlet_id, pincode)
  WHERE is_active = true;

CREATE TRIGGER trg_outlet_service_areas_updated_at
  BEFORE UPDATE ON public.outlet_service_areas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Product Images (Supabase Storage backed catalog media)
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'product-images',
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (product_id, brand_id) REFERENCES public.products(id, brand_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_product_primary_image
  ON public.product_images(product_id)
  WHERE is_primary = true;

-- 5. Sold-Out History Log (captures every outlet availability transition)
CREATE TABLE IF NOT EXISTS public.sold_out_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  product_id UUID NOT NULL,
  previous_available BOOLEAN,
  new_available BOOLEAN NOT NULL,
  manual_status public.manual_stock_status NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  changed_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id, brand_id) REFERENCES public.products(id, brand_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sold_out_records_outlet_time
  ON public.sold_out_records(outlet_id, changed_at DESC);

CREATE OR REPLACE FUNCTION public.log_sold_out_record()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR (OLD.is_available IS DISTINCT FROM NEW.is_available OR OLD.manual_status IS DISTINCT FROM NEW.manual_status) THEN
    INSERT INTO public.sold_out_records (
      outlet_id, brand_id, product_id, previous_available, new_available, manual_status, reason, changed_by
    ) VALUES (
      NEW.outlet_id,
      NEW.brand_id,
      NEW.product_id,
      CASE WHEN TG_OP = 'UPDATE' THEN OLD.is_available ELSE NULL END,
      NEW.is_available,
      NEW.manual_status,
      COALESCE(NEW.reason, ''),
      NEW.updated_by
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_record_sold_out_history ON public.outlet_product_availability;
CREATE TRIGGER trg_record_sold_out_history
  AFTER INSERT OR UPDATE ON public.outlet_product_availability
  FOR EACH ROW EXECUTE FUNCTION public.log_sold_out_record();

-- 6. Customer Favorites (replaces CraveIt browser-only favorites)
CREATE TABLE IF NOT EXISTS public.customer_favorites (
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  brand_id UUID NOT NULL,
  product_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (customer_id, product_id),
  FOREIGN KEY (product_id, brand_id) REFERENCES public.products(id, brand_id) ON DELETE CASCADE
);

-- 7. Relational Order Item Add-ons Snapshot
CREATE TABLE IF NOT EXISTS public.order_item_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  addon_id UUID REFERENCES public.addons(id) ON DELETE SET NULL,
  addon_group_snapshot TEXT NOT NULL,
  addon_name_snapshot TEXT NOT NULL,
  price_delta_paise INTEGER NOT NULL DEFAULT 0 CHECK (price_delta_paise >= 0),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS idx_order_item_addons_item ON public.order_item_addons(order_item_id);

-- 8. Payment Webhook Events (server-only replay log)
CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider public.payment_provider NOT NULL,
  brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  webhook_event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  signature_valid BOOLEAN NOT NULL DEFAULT false,
  payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ,
  processing_error TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Printer Jobs Queue (durable replacement for legacy Order.printed boolean)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'printer_job_status') THEN
    CREATE TYPE public.printer_job_status AS ENUM ('queued', 'dispatched', 'printed', 'failed');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.printer_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  status public.printer_job_status NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error TEXT,
  payload_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dispatched_at TIMESTAMPTZ,
  printed_at TIMESTAMPTZ,
  FOREIGN KEY (order_id, brand_id, outlet_id) REFERENCES public.orders(id, brand_id, outlet_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_printer_jobs_pending
  ON public.printer_jobs(outlet_id, created_at ASC)
  WHERE status IN ('queued', 'dispatched');

-- Protect customers.is_active from self-modification by authenticated customers
CREATE OR REPLACE FUNCTION public.guard_customer_self_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, auth
AS $$
DECLARE
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF v_jwt_role = 'service_role' OR current_user IN ('postgres', 'service_role') OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    RAISE EXCEPTION 'Forbidden: customers cannot alter account active status';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_customer_self_update ON public.customers;
CREATE TRIGGER trg_guard_customer_self_update
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.guard_customer_self_update();
