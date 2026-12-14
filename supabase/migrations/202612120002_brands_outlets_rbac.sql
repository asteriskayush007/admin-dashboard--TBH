-- Migration 0002: Brands, Outlets, User Profiles, RBAC Roles/Permissions, and Brand/Outlet Assignments

-- 1. Brands
CREATE TABLE public.brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug public.brand_slug NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  tagline TEXT,
  accent_hex TEXT NOT NULL CHECK (accent_hex ~ '^#[0-9A-Fa-f]{6}$'),
  theme_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  support_email TEXT,
  support_phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_brands_updated_at
  BEFORE UPDATE ON public.brands
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Outlets (each outlet belongs strictly to one brand)
CREATE TABLE public.outlets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  address_line TEXT NOT NULL DEFAULT '',
  zone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  pincode TEXT NOT NULL DEFAULT '',
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  delivery_radius_km NUMERIC(5, 2) NOT NULL DEFAULT 6.0 CHECK (delivery_radius_km > 0),
  operational_status public.outlet_operational_status NOT NULL DEFAULT 'open',
  opening_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  kitchen_facility_code TEXT, -- Optional shared physical facility code for dark kitchens
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, brand_id)
);

CREATE INDEX idx_outlets_brand_id ON public.outlets(brand_id);
CREATE INDEX idx_outlets_status ON public.outlets(brand_id, operational_status) WHERE is_active = true;

CREATE TRIGGER trg_outlets_updated_at
  BEFORE UPDATE ON public.outlets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. User Profiles (shared auth.users mirror; zero privilege flags stored here)
CREATE TABLE public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Roles and Permissions
CREATE TABLE public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[a-z_]+$'),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.permissions (
  code TEXT PRIMARY KEY CHECK (code ~ '^[a-z_]+:[a-z_]+$'),
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_code TEXT NOT NULL REFERENCES public.permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_code)
);

-- Seed canonical roles and permissions safely (structural metadata, idempotent)
INSERT INTO public.roles (code, name, description, is_system) VALUES
  ('super_admin', 'Super Admin', 'Full access across all authorized brands, outlets, and security settings.', true),
  ('brand_manager', 'Brand Manager', 'Manages assigned brand(s), outlets, menus, orders, and analytics.', true),
  ('outlet_manager', 'Outlet Manager', 'Operates assigned outlet orders, availability, and local inventory.', true),
  ('finance_analyst', 'Finance Analyst', 'Read-only visibility into payments, settlements, refunds, and revenue.', true),
  ('marketing_manager', 'Marketing Manager', 'Manages cross-brand Global Offers independently of outlets.', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, description) VALUES
  ('dashboard:view', 'View brand/outlet dashboard metrics'),
  ('brands:manage', 'View and configure assigned brands'),
  ('outlets:manage', 'View and update assigned outlets'),
  ('orders:manage', 'View and transition order statuses'),
  ('menu:manage', 'Manage products, categories, variants, add-ons, and sold-out state'),
  ('inventory:manage', 'Manage outlet inventory and reorder requests'),
  ('offers:manage', 'Create, update, pause, resume, and archive Global Offers'),
  ('payments:view', 'View payment configurations, transactions, and refunds'),
  ('payments:refund', 'Initiate verified refund workflows'),
  ('customers:view', 'View customer profiles and order summaries'),
  ('analytics:view', 'View operational and financial reports'),
  ('staff:manage', 'Manage staff roster records for assigned scope'),
  ('settings:manage', 'Update outlet operational settings'),
  ('auth:manage', 'Manage RBAC assignments and view audit logs')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.code = 'super_admin'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard:view', 'brands:manage', 'outlets:manage', 'orders:manage',
  'menu:manage', 'inventory:manage', 'offers:manage', 'customers:view',
  'analytics:view', 'staff:manage', 'settings:manage'
)
WHERE r.code = 'brand_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard:view', 'outlets:manage', 'orders:manage', 'menu:manage', 'inventory:manage'
)
WHERE r.code = 'outlet_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard:view', 'payments:view', 'analytics:view'
)
WHERE r.code = 'finance_analyst'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'dashboard:view', 'offers:manage', 'analytics:view'
)
WHERE r.code = 'marketing_manager'
ON CONFLICT DO NOTHING;

-- 5. User Brand & Outlet Assignments
CREATE TABLE public.user_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  brand_id UUID REFERENCES public.brands(id) ON DELETE CASCADE,
  outlet_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- If an outlet is assigned, brand_id must also be present and match outlet.brand_id
  CHECK (outlet_id IS NULL OR brand_id IS NOT NULL),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE
);

-- Prevent duplicate active assignments for the exact same user + role + scope
CREATE UNIQUE INDEX uq_user_assignment_scope
  ON public.user_assignments (
    user_id,
    role_id,
    COALESCE(brand_id, '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE(outlet_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  WHERE is_active = true;

CREATE INDEX idx_user_assignments_lookup
  ON public.user_assignments(user_id, brand_id, outlet_id)
  WHERE is_active = true;

CREATE TRIGGER trg_user_assignments_updated_at
  BEFORE UPDATE ON public.user_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent privilege escalation: non-super-admins cannot insert/update user_assignments,
-- and even authenticated users cannot modify their own super_admin status directly.
CREATE OR REPLACE FUNCTION public.enforce_assignment_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_role_code TEXT;
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_actor UUID := auth.uid();
  v_actor_is_super BOOLEAN := false;
BEGIN
  SELECT code INTO v_role_code FROM public.roles WHERE id = NEW.role_id;
  IF v_role_code IS NULL THEN
    RAISE EXCEPTION 'Invalid role_id';
  END IF;

  -- Enforce scope shape per role
  IF v_role_code = 'outlet_manager' AND NEW.outlet_id IS NULL THEN
    RAISE EXCEPTION 'outlet_manager assignment requires a non-null outlet_id';
  END IF;

  IF v_role_code = 'brand_manager' AND NEW.brand_id IS NULL THEN
    RAISE EXCEPTION 'brand_manager assignment requires a non-null brand_id';
  END IF;

  -- Service role (migrations/admin server scripts) bypasses interactive actor check
  IF v_jwt_role = 'service_role' OR current_user IN ('postgres', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Unauthenticated assignment modification is forbidden';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.user_assignments ua
    JOIN public.roles r ON r.id = ua.role_id
    WHERE ua.user_id = v_actor AND ua.is_active = true AND r.code = 'super_admin'
  ) INTO v_actor_is_super;

  IF NOT v_actor_is_super THEN
    RAISE EXCEPTION 'Only an existing super_admin or service_role may manage role assignments';
  END IF;

  IF NEW.user_id = v_actor AND v_role_code = 'super_admin' AND TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Self-granting super_admin is forbidden';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_assignment_integrity
  BEFORE INSERT OR UPDATE ON public.user_assignments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_assignment_integrity();
