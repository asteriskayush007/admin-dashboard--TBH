import type { BrandId } from '@/types/brand';

export const STORAGE_BUCKETS = {
  BRAND_LOGOS: 'brand-logos',
  PRODUCT_IMAGES: 'product-images',
  OFFER_BANNERS: 'offer-banners',
  RECEIPT_ARCHIVES: 'receipt-archives',
} as const;

export const MEDIA_CONSTRAINTS = {
  maxProductBytes: 5 * 1024 * 1024, // 5 MiB
  maxLogoBytes: 2 * 1024 * 1024, // 2 MiB
  productMimeTypes: ['image/png', 'image/jpeg', 'image/webp'] as const,
  logoMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'] as const,
};

function sanitizeSegment(segment: string): string {
  return segment
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function buildBrandLogoPath(brandSlug: BrandId, filename: string): string {
  return `${brandSlug}/logo/${Date.now()}-${sanitizeSegment(filename)}`;
}

export function buildProductImagePath(
  brandSlug: BrandId,
  productId: string,
  filename: string
): string {
  return `${brandSlug}/products/${sanitizeSegment(productId)}/${Date.now()}-${sanitizeSegment(filename)}`;
}

export function buildOfferBannerPath(offerId: string, filename: string): string {
  return `offers/${sanitizeSegment(offerId)}/${Date.now()}-${sanitizeSegment(filename)}`;
}

export function validateMediaUpload(
  file: { type: string; size: number; name: string },
  kind: 'logo' | 'product' | 'offer'
): { valid: true } | { valid: false; error: string } {
  const allowed =
    kind === 'logo'
      ? (MEDIA_CONSTRAINTS.logoMimeTypes as readonly string[])
      : (MEDIA_CONSTRAINTS.productMimeTypes as readonly string[]);
  const maxBytes =
    kind === 'logo' ? MEDIA_CONSTRAINTS.maxLogoBytes : MEDIA_CONSTRAINTS.maxProductBytes;

  if (!allowed.includes(file.type)) {
    return {
      valid: false,
      error: `Unsupported file type (${file.type}). Allowed: ${allowed.join(', ')}.`,
    };
  }

  if (file.size <= 0 || file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      error: `File "${file.name}" exceeds the ${maxMb} MB upload limit.`,
    };
  }

  return { valid: true };
}
