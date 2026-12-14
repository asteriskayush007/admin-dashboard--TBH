import { BRAND_LIST, BRAND_REGISTRY } from '@/lib/brands';
import { MOCK_WORKSPACE_OUTLETS } from '@/services/workspace/mockWorkspaceData';
import type { BrandId } from '@/types/brand';
import type {
  BrandWithAccessSummary,
  OutletWithAccess,
  WorkspaceDirectoryService,
} from '@/types/workspace';

/**
 * CLEARLY MARKED MOCK WORKSPACE DIRECTORY ADAPTER
 * Evaluates client-side access hints (`userBrandScopes`, `userOutletScopes`)
 * purely for UX previews. Authoritative scoping must live on the backend.
 */
const SIMULATED_FETCH_MS = 260;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isOutletPermitted(
  brandId: BrandId,
  outletId: string,
  userBrandScopes: BrandId[],
  userOutletScopes: string[] | 'all'
): boolean {
  if (!userBrandScopes.includes(brandId)) return false;
  if (userOutletScopes === 'all') return true;
  return userOutletScopes.includes(outletId);
}

export class MockWorkspaceAdapter implements WorkspaceDirectoryService {
  readonly providerName = 'MockWorkspaceAdapter (Preview Only)';
  readonly isMock = true;

  async fetchBrandSummaries(
    userBrandScopes: BrandId[],
    userOutletScopes: string[] | 'all'
  ): Promise<BrandWithAccessSummary[]> {
    await delay(SIMULATED_FETCH_MS);

    return BRAND_LIST.map((brand) => {
      const brandOutlets = MOCK_WORKSPACE_OUTLETS.filter(
        (o) => o.brandId === brand.id
      );
      const accessibleCount = brandOutlets.filter((o) =>
        isOutletPermitted(brand.id, o.id, userBrandScopes, userOutletScopes)
      ).length;

      return {
        brand,
        totalOutlets: brandOutlets.length,
        openOutlets: brandOutlets.filter((o) => o.status === 'open').length,
        accessibleOutlets: accessibleCount,
        hasAccess: userBrandScopes.includes(brand.id) && accessibleCount > 0,
      };
    });
  }

  async fetchOutlets(
    userBrandScopes: BrandId[],
    userOutletScopes: string[] | 'all'
  ): Promise<OutletWithAccess[]> {
    await delay(SIMULATED_FETCH_MS);

    return MOCK_WORKSPACE_OUTLETS.map((outlet) => ({
      outlet,
      brand: BRAND_REGISTRY[outlet.brandId],
      hasAccess: isOutletPermitted(
        outlet.brandId,
        outlet.id,
        userBrandScopes,
        userOutletScopes
      ),
    }));
  }
}
