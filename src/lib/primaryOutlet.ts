import type { BrandId } from '@/types/brand';
import type { OutletWithAccess } from '@/types/workspace';

const PRIMARY_OUTLET_CODES: Record<BrandId, string[]> = {
  tbh: ['TBH-LCKO-01'],
  bawaal: ['BWL-LCKO-01'],
  'crave-it': ['CRV-LCKO-01', 'CRV-MAIN-01', 'CRV-PRIMARY-01', 'CRV-NAWABI-DASTARKHWAN'],
};

/**
 * Resolves the single primary outlet for a brand.
 * Each brand operates under a single primary outlet in the Admin workspace.
 */
export function getPrimaryOutletForBrand(
  outlets: OutletWithAccess[],
  brandId: BrandId
): OutletWithAccess | null {
  const accessible = outlets.filter(
    (entry) => entry.outlet.brandId === brandId && entry.hasAccess
  );

  if (accessible.length === 0) {
    return null;
  }

  const realOutlets = accessible.filter((entry) => !entry.outlet.isMockData);
  const candidates = realOutlets.length > 0 ? realOutlets : accessible;

  const preferredCodes = PRIMARY_OUTLET_CODES[brandId] ?? [];
  for (const code of preferredCodes) {
    const match = candidates.find(
      (entry) => entry.outlet.code.toUpperCase() === code.toUpperCase()
    );
    if (match) {
      return match;
    }
  }

  const openMatch = candidates.find((entry) => entry.outlet.status === 'open');
  return openMatch ?? candidates[0] ?? null;
}
