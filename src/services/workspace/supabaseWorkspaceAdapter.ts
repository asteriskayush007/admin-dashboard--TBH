import { apiClient, isCentralApiConfigured } from '@/lib/apiClient';
import { BRAND_LIST, BRAND_REGISTRY } from '@/lib/brands';
import { isSupabaseConfigured, supabaseRest } from '@/lib/supabaseClient';
import { getStoredSupabaseAccessToken } from '@/services/auth/supabaseAuthAdapter';
import type { BrandId } from '@/types/brand';
import type {
  BrandWithAccessSummary,
  OutletOperationalStatus,
  OutletWithAccess,
  WorkspaceDirectoryService,
  WorkspaceOutlet,
} from '@/types/workspace';

interface DbBrandRecord {
  id: string;
  slug: BrandId;
  name: string;
}

interface DbOutletRecord {
  id: string;
  brand_id: string;
  code: string;
  name: string;
  zone?: string;
  city?: string;
  operational_status?: string;
  is_active: boolean;
}

function normalizeStatus(status?: string): OutletOperationalStatus {
  if (status === 'paused' || status === 'maintenance') return status;
  return 'open';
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

async function fetchLiveBrandsAndOutlets(): Promise<{
  brands: DbBrandRecord[];
  outlets: DbOutletRecord[];
}> {
  const token = getStoredSupabaseAccessToken();

  if (isCentralApiConfigured()) {
    try {
      const [brands, outlets] = await Promise.all([
        apiClient.get<DbBrandRecord[]>('/api/v1/brands', token),
        apiClient.get<DbOutletRecord[]>('/api/v1/outlets', token),
      ]);
      return { brands, outlets };
    } catch {
      // Fallback to direct Supabase REST if Central Express isn't up locally
    }
  }

  if (isSupabaseConfigured()) {
    const [brands, outlets] = await Promise.all([
      supabaseRest<DbBrandRecord[]>('brands?is_active=eq.true&select=id,slug,name', token),
      supabaseRest<DbOutletRecord[]>('outlets?is_active=eq.true&select=id,brand_id,code,name,zone,city,operational_status,is_active', token),
    ]);
    return { brands, outlets };
  }

  return { brands: [], outlets: [] };
}

/**
 * Live Supabase + Central Backend Workspace Adapter.
 * Renders strictly real brands and real database outlets (zero invented outlet rows).
 */
export class SupabaseWorkspaceAdapter implements WorkspaceDirectoryService {
  readonly providerName = 'SupabaseWorkspaceAdapter (Live Database)';
  readonly isMock = false;

  async fetchOutlets(
    userBrandScopes: BrandId[],
    userOutletScopes: string[] | 'all'
  ): Promise<OutletWithAccess[]> {
    const { brands, outlets } = await fetchLiveBrandsAndOutlets();
    const slugById = new Map<string, BrandId>(brands.map((b) => [b.id, b.slug]));

    return outlets
      .map((o): OutletWithAccess | null => {
        const brandSlug = slugById.get(o.brand_id);
        if (!brandSlug || !BRAND_REGISTRY[brandSlug]) return null;
        const mappedOutlet: WorkspaceOutlet = {
          id: o.id,
          code: o.code,
          brandId: brandSlug,
          name: o.name,
          zone: o.zone || '',
          city: o.city || '',
          status: normalizeStatus(o.operational_status),
          activeOrders: 0,
          avgPrepMinutes: 0,
          isMockData: false,
        };
        return {
          outlet: mappedOutlet,
          brand: BRAND_REGISTRY[brandSlug],
          hasAccess: isOutletPermitted(
            brandSlug,
            o.id,
            userBrandScopes,
            userOutletScopes
          ),
        };
      })
      .filter((x): x is OutletWithAccess => Boolean(x));
  }

  async fetchBrandSummaries(
    userBrandScopes: BrandId[],
    userOutletScopes: string[] | 'all'
  ): Promise<BrandWithAccessSummary[]> {
    const allOutlets = await this.fetchOutlets(userBrandScopes, userOutletScopes);

    return BRAND_LIST.map((brand) => {
      const brandOutlets = allOutlets.filter((o) => o.outlet.brandId === brand.id);
      const accessible = brandOutlets.filter((o) => o.hasAccess);
      return {
        brand,
        totalOutlets: brandOutlets.length,
        openOutlets: brandOutlets.filter((o) => o.outlet.status === 'open').length,
        accessibleOutlets: accessible.length,
        hasAccess: userBrandScopes.includes(brand.id),
      };
    });
  }
}
