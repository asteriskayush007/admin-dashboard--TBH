-- Migration 0005: Payment Configurations & Secrets, Transactions, Refunds, Staff, Notifications, and Immutable Audit Logs

-- 17a. Brand-Level Payment Configurations (safe non-secret metadata only)
CREATE TABLE public.payment_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  provider public.payment_provider NOT NULL,
  public_key_id TEXT NOT NULL, -- e.g. publishable key ID only; NEVER secret key
  cod_enabled BOOLEAN NOT NULL DEFAULT true,
  upi_enabled BOOLEAN NOT NULL DEFAULT true,
  card_enabled BOOLEAN NOT NULL DEFAULT true,
  is_live_mode BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (brand_id, provider)
);

CREATE TRIGGER trg_payment_configs_updated_at
  BEFORE UPDATE ON public.payment_configurations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 17b. Server-Only Payment Gateway Secrets (ZERO RLS access for anon/authenticated)
CREATE TABLE public.payment_configuration_secrets (
  payment_config_id UUID PRIMARY KEY REFERENCES public.payment_configurations(id) ON DELETE CASCADE,
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  vault_secret_name TEXT NOT NULL, -- Reference to Supabase Vault / KMS secret name
  webhook_secret_hash TEXT NOT NULL,
  rotated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL
);

-- 18. Payment Transactions
CREATE TABLE public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  provider public.payment_provider NOT NULL,
  provider_order_id TEXT,
  provider_payment_id TEXT,
  webhook_event_id TEXT UNIQUE, -- Idempotency key for gateway webhooks
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status public.payment_status NOT NULL DEFAULT 'pending',
  signature_verified BOOLEAN NOT NULL DEFAULT false,
  raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (order_id, brand_id, outlet_id) REFERENCES public.orders(id, brand_id, outlet_id) ON DELETE CASCADE
);

CREATE INDEX idx_payment_tx_brand_status ON public.payment_transactions(brand_id, status, created_at DESC);

CREATE TRIGGER trg_payment_tx_updated_at
  BEFORE UPDATE ON public.payment_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 19. Refunds
CREATE TABLE public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_transaction_id UUID NOT NULL REFERENCES public.payment_transactions(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
  outlet_id UUID NOT NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  reason TEXT NOT NULL,
  provider_refund_id TEXT UNIQUE,
  status public.refund_status NOT NULL DEFAULT 'requested',
  requested_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE RESTRICT
);

CREATE INDEX idx_refunds_brand_status ON public.refunds(brand_id, status, created_at DESC);

CREATE TRIGGER trg_refunds_updated_at
  BEFORE UPDATE ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 25. Staff (brand & outlet operational roster)
CREATE TABLE public.staff_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  brand_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  full_name TEXT NOT NULL,
  designation TEXT NOT NULL,
  phone TEXT,
  shift_label TEXT NOT NULL DEFAULT 'Day Shift',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE
);

CREATE INDEX idx_staff_brand_outlet ON public.staff_members(brand_id, outlet_id) WHERE is_active = true;

CREATE TRIGGER trg_staff_members_updated_at
  BEFORE UPDATE ON public.staff_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 26. Notifications
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  brand_id UUID REFERENCES public.brands(id) ON DELETE CASCADE,
  outlet_id UUID,
  category TEXT NOT NULL DEFAULT 'system' CHECK (category IN ('order', 'inventory', 'sold_out', 'offer', 'system')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  action_path TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (outlet_id IS NULL OR brand_id IS NOT NULL),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE
);

CREATE INDEX idx_notifications_recipient ON public.notifications(recipient_user_id, is_read, created_at DESC);

-- 27. Audit Logs (immutable append-only trail for sensitive admin actions)
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  actor_role_snapshot TEXT,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT NOT NULL,
  brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  outlet_id UUID REFERENCES public.outlets(id) ON DELETE SET NULL,
  old_data JSONB,
  new_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_brand_time ON public.audit_logs(brand_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor_time ON public.audit_logs(actor_user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only; % is prohibited', TG_OP;
END;
$$;

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();
