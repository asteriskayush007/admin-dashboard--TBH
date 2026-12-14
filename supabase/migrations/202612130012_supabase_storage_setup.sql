-- Migration 0012: Supabase Storage Buckets, Logical Paths, MIME/Size Validation & Policies
-- Safe on hosted Supabase (where storage.objects is owned by supabase_storage_admin),
-- local Supabase CLI stacks, and standalone PostgreSQL test runners.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'storage' AND table_name = 'buckets'
  ) THEN
    IF has_table_privilege(current_user, 'storage.buckets', 'INSERT, UPDATE') THEN
      -- 1. Brand Logos (public read; logical path: <brand_slug>/logo/*)
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES (
        'brand-logos',
        'brand-logos',
        true,
        2097152, -- 2 MiB max
        ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
      )
      ON CONFLICT (id) DO UPDATE SET
        public = EXCLUDED.public,
        file_size_limit = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;

      -- 2. Product Images (public read; logical path: <brand_slug>/products/<product_id>/*)
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES (
        'product-images',
        'product-images',
        true,
        5242880, -- 5 MiB max
        ARRAY['image/png', 'image/jpeg', 'image/webp']
      )
      ON CONFLICT (id) DO UPDATE SET
        public = EXCLUDED.public,
        file_size_limit = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;

      -- 3. Global Offer Banners (public read; logical path: offers/<offer_id>/*)
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES (
        'offer-banners',
        'offer-banners',
        true,
        5242880, -- 5 MiB max
        ARRAY['image/png', 'image/jpeg', 'image/webp']
      )
      ON CONFLICT (id) DO UPDATE SET
        public = EXCLUDED.public,
        file_size_limit = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;

      -- 4. Private Receipt / Invoice Archives (strictly private)
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES (
        'receipt-archives',
        'receipt-archives',
        false,
        2097152, -- 2 MiB max
        ARRAY['application/pdf']
      )
      ON CONFLICT (id) DO UPDATE SET
        public = EXCLUDED.public,
        file_size_limit = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;
    ELSE
      RAISE NOTICE 'Skipping storage.buckets upsert in migration 0012: role % lacks INSERT/UPDATE on storage.buckets.', current_user;
    END IF;
  END IF;
END $$;

-- Storage Object RLS Policies (requires table ownership of storage.objects)
-- On hosted Supabase, storage.objects is owned by supabase_storage_admin while CLI/SQL runs as postgres.
-- When owner access is unavailable, skip policy DDL cleanly so migrations remain non-blocking,
-- and apply these 4 policies via Supabase Dashboard -> Storage -> Policies.
DO $$
DECLARE
  v_objects_owner TEXT;
  v_can_manage_policies BOOLEAN := false;
BEGIN
  SELECT pg_get_userbyid(c.relowner)
  INTO v_objects_owner
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage'
    AND c.relname = 'objects'
    AND c.relkind IN ('r', 'p');

  IF v_objects_owner IS NOT NULL THEN
    SELECT (
      pg_has_role(current_user, v_objects_owner, 'MEMBER')
      OR EXISTS (
        SELECT 1 FROM pg_roles r
        WHERE r.rolname = current_user AND r.rolsuper
      )
    )
    INTO v_can_manage_policies;
  END IF;

  IF v_can_manage_policies THEN
    DROP POLICY IF EXISTS storage_public_media_read ON storage.objects;
    CREATE POLICY storage_public_media_read ON storage.objects FOR SELECT
      TO anon, authenticated
      USING (bucket_id IN ('brand-logos', 'product-images', 'offer-banners'));

    DROP POLICY IF EXISTS storage_brand_media_manage ON storage.objects;
    CREATE POLICY storage_brand_media_manage ON storage.objects FOR ALL
      TO authenticated
      USING (
        bucket_id IN ('brand-logos', 'product-images')
        AND public.has_permission('menu:manage')
        AND EXISTS (
          SELECT 1 FROM public.brands b
          WHERE b.slug::text = split_part(name, '/', 1)
            AND public.can_access_brand(b.id)
        )
      )
      WITH CHECK (
        bucket_id IN ('brand-logos', 'product-images')
        AND public.has_permission('menu:manage')
        AND EXISTS (
          SELECT 1 FROM public.brands b
          WHERE b.slug::text = split_part(name, '/', 1)
            AND public.can_access_brand(b.id)
        )
      );

    DROP POLICY IF EXISTS storage_offer_banners_manage ON storage.objects;
    CREATE POLICY storage_offer_banners_manage ON storage.objects FOR ALL
      TO authenticated
      USING (bucket_id = 'offer-banners' AND public.has_permission('offers:manage'))
      WITH CHECK (bucket_id = 'offer-banners' AND public.has_permission('offers:manage'));

    DROP POLICY IF EXISTS storage_receipt_archives_read ON storage.objects;
    CREATE POLICY storage_receipt_archives_read ON storage.objects FOR SELECT
      TO authenticated
      USING (
        bucket_id = 'receipt-archives'
        AND EXISTS (
          SELECT 1 FROM public.brands b
          WHERE b.slug::text = split_part(name, '/', 1)
            AND (public.has_permission('payments:view') AND public.can_access_brand(b.id))
        )
      );
  ELSIF v_objects_owner IS NOT NULL THEN
    RAISE NOTICE 'Skipping storage.objects policy DDL in migration 0012: role % is not owner of storage.objects (owner: %). Create the 4 storage policies in Supabase Dashboard -> Storage -> Policies.', current_user, v_objects_owner;
  END IF;
END $$;
