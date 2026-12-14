-- Migration 0003: Categories, Products, Variants, Add-ons, Outlet Inventory, and Outlet-Isolated Availability

-- 6. Categories (brand-scoped)
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  image_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (brand_id, slug),
  UNIQUE (id, brand_id)
);

CREATE INDEX idx_categories_brand_sort ON public.categories(brand_id, sort_order) WHERE is_active = true;

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Products (brand-scoped; composite FK ensures category belongs to the same brand)
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  category_id UUID NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_veg BOOLEAN NOT NULL DEFAULT true,
  image_url TEXT,
  prep_time_mins INTEGER NOT NULL DEFAULT 20 CHECK (prep_time_mins > 0),
  calories_label TEXT,
  heritage_story TEXT,
  ingredients TEXT[] NOT NULL DEFAULT '{}',
  is_bestseller BOOLEAN NOT NULL DEFAULT false,
  is_chef_special BOOLEAN NOT NULL DEFAULT false,
  is_spicy BOOLEAN NOT NULL DEFAULT false,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (brand_id, sku),
  UNIQUE (id, brand_id),
  FOREIGN KEY (category_id, brand_id) REFERENCES public.categories(id, brand_id) ON DELETE RESTRICT
);

CREATE INDEX idx_products_brand_category ON public.products(brand_id, category_id) WHERE is_archived = false;

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Product Variants (half / full / single portions stored in integer paise)
CREATE TABLE public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  brand_id UUID NOT NULL,
  portion_key public.portion_option NOT NULL DEFAULT 'full',
  label TEXT NOT NULL,
  pieces_label TEXT,
  price_paise INTEGER NOT NULL CHECK (price_paise >= 0),
  original_price_paise INTEGER CHECK (original_price_paise IS NULL OR original_price_paise >= price_paise),
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, portion_key),
  UNIQUE (id, product_id),
  FOREIGN KEY (product_id, brand_id) REFERENCES public.products(id, brand_id) ON DELETE CASCADE
);

CREATE INDEX idx_product_variants_product ON public.product_variants(product_id) WHERE is_active = true;

CREATE TRIGGER trg_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Add-ons (brand-scoped customization groups & options)
CREATE TABLE public.addon_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  min_select INTEGER NOT NULL DEFAULT 0 CHECK (min_select >= 0),
  max_select INTEGER NOT NULL DEFAULT 3 CHECK (max_select >= min_select),
  is_required BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, brand_id)
);

CREATE TABLE public.addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  addon_group_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  name TEXT NOT NULL,
  price_paise INTEGER NOT NULL DEFAULT 0 CHECK (price_paise >= 0),
  is_veg BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (addon_group_id, brand_id) REFERENCES public.addon_groups(id, brand_id) ON DELETE CASCADE
);

CREATE TABLE public.product_addon_groups (
  product_id UUID NOT NULL,
  addon_group_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, addon_group_id),
  FOREIGN KEY (product_id, brand_id) REFERENCES public.products(id, brand_id) ON DELETE CASCADE,
  FOREIGN KEY (addon_group_id, brand_id) REFERENCES public.addon_groups(id, brand_id) ON DELETE CASCADE
);

-- 10. Outlet Inventory & Reorder Requests (strictly outlet-isolated)
CREATE TABLE public.outlet_inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'kg',
  current_qty NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (current_qty >= 0),
  reorder_threshold NUMERIC(12, 3) NOT NULL DEFAULT 5 CHECK (reorder_threshold >= 0),
  par_level NUMERIC(12, 3) NOT NULL DEFAULT 20 CHECK (par_level >= reorder_threshold),
  updated_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (outlet_id, sku),
  UNIQUE (id, outlet_id),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE
);

CREATE INDEX idx_outlet_inventory_low
  ON public.outlet_inventory_items(outlet_id, brand_id)
  WHERE current_qty <= reorder_threshold;

CREATE TRIGGER trg_outlet_inventory_updated_at
  BEFORE UPDATE ON public.outlet_inventory_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.reorder_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  requested_qty NUMERIC(12, 3) NOT NULL CHECK (requested_qty > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'ordered', 'received', 'cancelled')),
  notes TEXT,
  requested_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE,
  FOREIGN KEY (inventory_item_id, outlet_id) REFERENCES public.outlet_inventory_items(id, outlet_id) ON DELETE CASCADE
);

CREATE TRIGGER trg_reorder_requests_updated_at
  BEFORE UPDATE ON public.reorder_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. Product Availability / Sold-Out Management (strictly keyed per outlet_id + product_id)
-- Guarantees marking Paneer Tikka Sold Out at Outlet A NEVER affects Outlet B or other brands.
CREATE TABLE public.outlet_product_availability (
  outlet_id UUID NOT NULL,
  product_id UUID NOT NULL,
  brand_id UUID NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT true,
  manual_status public.manual_stock_status NOT NULL DEFAULT 'in_stock',
  auto_stock_status public.auto_stock_status NOT NULL DEFAULT 'sync_pending',
  price_override_paise INTEGER CHECK (price_override_paise IS NULL OR price_override_paise >= 0),
  reason TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (outlet_id, product_id),
  FOREIGN KEY (outlet_id, brand_id) REFERENCES public.outlets(id, brand_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id, brand_id) REFERENCES public.products(id, brand_id) ON DELETE CASCADE
);

CREATE INDEX idx_availability_brand_outlet
  ON public.outlet_product_availability(brand_id, outlet_id, is_available);

CREATE TRIGGER trg_outlet_availability_updated_at
  BEFORE UPDATE ON public.outlet_product_availability
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
