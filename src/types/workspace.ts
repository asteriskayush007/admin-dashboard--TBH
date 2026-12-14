import type { BrandDefinition, BrandId } from '@/types/brand';

export type OutletOperationalStatus = 'open' | 'paused' | 'maintenance';

export interface WorkspaceOutlet {
  id: string;
  code: string;
  brandId: BrandId;
  name: string;
  zone: string;
  city: string;
  status: OutletOperationalStatus;
  activeOrders: number;
  avgPrepMinutes: number;
  isMockData?: boolean;
}

export interface BrandWithAccessSummary {
  brand: BrandDefinition;
  totalOutlets: number;
  openOutlets: number;
  accessibleOutlets: number;
  hasAccess: boolean;
}

export interface OutletWithAccess {
  outlet: WorkspaceOutlet;
  brand: BrandDefinition;
  hasAccess: boolean;
}

export interface RecentOutletEntry {
  brandId: BrandId;
  brandName: string;
  outletId: string;
  outletName: string;
  accessedAt: string;
}

export interface WorkspaceDirectoryService {
  readonly providerName: string;
  readonly isMock: boolean;
  fetchBrandSummaries(
    userBrandScopes: BrandId[],
    userOutletScopes: string[] | 'all'
  ): Promise<BrandWithAccessSummary[]>;
  fetchOutlets(
    userBrandScopes: BrandId[],
    userOutletScopes: string[] | 'all'
  ): Promise<OutletWithAccess[]>;
}
