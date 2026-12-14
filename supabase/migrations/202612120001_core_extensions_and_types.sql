-- Migration 0001: Core enums, helper timestamp trigger, and shared domains
-- Centralized backend for TBH, The Bawaal Food, and Crave It.

CREATE TYPE public.brand_slug AS ENUM ('tbh', 'bawaal', 'crave-it');

CREATE TYPE public.outlet_operational_status AS ENUM (
  'open',
  'paused',
  'maintenance',
  'closed'
);

CREATE TYPE public.portion_option AS ENUM ('half', 'full', 'single');

CREATE TYPE public.manual_stock_status AS ENUM (
  'in_stock',
  'low_stock',
  'sold_out'
);

CREATE TYPE public.auto_stock_status AS ENUM (
  'healthy',
  'warning',
  'depleted',
  'sync_pending'
);

CREATE TYPE public.order_status AS ENUM (
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'delivered',
  'cancelled'
);

CREATE TYPE public.payment_status AS ENUM (
  'pending',
  'authorized',
  'paid',
  'failed',
  'refunded',
  'partially_refunded'
);

CREATE TYPE public.payment_provider AS ENUM (
  'razorpay',
  'cashfree',
  'payu',
  'stripe',
  'cod'
);

CREATE TYPE public.refund_status AS ENUM (
  'requested',
  'processing',
  'succeeded',
  'failed'
);

CREATE TYPE public.offer_status AS ENUM (
  'active',
  'scheduled',
  'paused',
  'expired',
  'draft',
  'archived'
);

CREATE TYPE public.offer_type AS ENUM (
  'promo_code',
  'flash_deal',
  'combo_bogo',
  'loyalty_milestone',
  'brand_campaign'
);

CREATE TYPE public.discount_kind AS ENUM (
  'percentage',
  'flat',
  'bogo',
  'product_specific'
);

CREATE TYPE public.offer_target_mode AS ENUM (
  'include',
  'exclude'
);

-- Shared updated_at maintenance trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;
