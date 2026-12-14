# Phase 2 — Supabase Storage Buckets, Paths & Access Rules

**Migration:** `admin-dashboard/supabase/migrations/202612130012_supabase_storage_setup.sql`  
**Typed Client Helper:** `admin-dashboard/src/lib/supabaseStorage.ts`

---

## 1. Bucket Architecture & Logical Folder Layout

| Bucket ID | Access Mode | Size Limit | Allowed MIME Types | Logical Path Structure |
| :--- | :--- | :--- | :--- | :--- |
| **`brand-logos`** | Public Read, Admin Scoped Write | `2 MiB` | `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml` | `{brand_slug}/logo/{timestamp}-{sanitized_filename}` (e.g. `tbh/logo/1765-logo.png`) |
| **`product-images`** | Public Read, Brand Scoped Write | `5 MiB` | `image/png`, `image/jpeg`, `image/webp` | `{brand_slug}/products/{product_id}/{timestamp}-{sanitized_filename}` |
| **`offer-banners`** | Public Read, Offer Manager Write | `5 MiB` | `image/png`, `image/jpeg`, `image/webp` | `offers/{offer_id}/{timestamp}-{sanitized_filename}` |
| **`receipt-archives`** | **Strictly Private** (`public = false`) | `2 MiB` | `application/pdf` | `{brand_slug}/receipts/{order_number}.pdf` |

---

## 2. Storage Authorization Rules (`storage.objects` RLS)

- **Public Storefronts (`anon`, `authenticated`)**: Read-only `SELECT` permitted on `brand-logos`, `product-images`, and `offer-banners` so Web & React Native storefronts load menu photos over Supabase CDN without hotlinking external `netlify.app` / `vercel.app` / `pexels.com` domains.
- **Brand Media Isolation (`brand-logos`, `product-images`)**: `INSERT`, `UPDATE`, `DELETE` require `has_permission('menu:manage')` AND verify the first path folder segment (`split_part(name, '/', 1)`) resolves to a `brands.slug` covered by `can_access_brand(b.id)`. A Bawaal Admin cannot overwrite TBH product images.
- **Offer Media (`offer-banners`)**: Requires `has_permission('offers:manage')` (`offer_manager` or `super_admin`).
- **Private Invoices (`receipt-archives`)**: No public URL access; readable only via signed server URLs or `payments:view` operators scoped to that brand's folder prefix.

---

## 3. Client-Side Pre-Upload Validation (`supabaseStorage.ts`)

Helper utilities `validateMediaUpload()`, `buildBrandLogoPath()`, `buildProductImagePath()`, and `buildOfferBannerPath()` sanitize filenames and verify MIME type and byte size before calling Supabase Storage upload APIs (server bucket constraints act as the authoritative enforcement layer).
