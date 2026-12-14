import type { BrandId } from '@/types/brand';

export type ManualStockStatus = 'in_stock' | 'low_stock' | 'sold_out';

export type AutoStockPlaceholderStatus =
  | 'auto_sync_pending'
  | 'threshold_healthy'
  | 'threshold_warning';

export interface CatalogAvailabilityItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  supportedBrands: BrandId[];
  price: number;
  autoStockPlaceholder: AutoStockPlaceholderStatus;
  autoStockThresholdHint: string;
  isVeg?: boolean;
  isMockData: boolean;
}

export interface OutletItemAvailabilityState {
  outletId: string;
  itemId: string;
  isAvailable: boolean;
  manualStatus: ManualStockStatus;
  reason: string;
  updatedAt: string;
  updatedBy: string;
}
