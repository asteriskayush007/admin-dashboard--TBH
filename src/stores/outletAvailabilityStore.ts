import { create } from 'zustand';
import { MOCK_CATALOG_ITEMS } from '@/services/inventory/mockCatalogAvailability';
import type { BrandId } from '@/types/brand';
import type {
  ManualStockStatus,
  OutletItemAvailabilityState,
} from '@/types/inventory';

function makeAvailabilityKey(outletId: string, itemId: string): string {
  return `${outletId}::${itemId}`;
}

const INITIAL_OVERRIDES: Record<string, OutletItemAvailabilityState> = {
  // Seed one isolated sold-out example at MOCK-OUTLET-TBH-02 only so operators can
  // verify MOCK-OUTLET-TBH-01 and other brands remain independently Available.
  [makeAvailabilityKey('MOCK-OUTLET-TBH-02', 'MOCK-ITEM-GALOUTI-PLATE')]: {
    outletId: 'MOCK-OUTLET-TBH-02',
    itemId: 'MOCK-ITEM-GALOUTI-PLATE',
    isAvailable: false,
    manualStatus: 'sold_out',
    reason: 'Batch exhausted at this outlet only (Mock Preview)',
    updatedAt: '2026-12-12T12:15:00+05:30',
    updatedBy: 'Outlet Shift Lead (Mock)',
  },
};

interface OutletAvailabilityState {
  /** Keyed strictly by `${outletId}::${itemId}` so toggling one outlet never mutates another. */
  recordsByOutletItem: Record<string, OutletItemAvailabilityState>;
  getItemState: (outletId: string, itemId: string) => OutletItemAvailabilityState;
  toggleAvailability: (params: {
    outletId: string;
    itemId: string;
    reason?: string;
    actor: string;
  }) => OutletItemAvailabilityState;
  setManualStockStatus: (params: {
    outletId: string;
    itemId: string;
    manualStatus: ManualStockStatus;
    reason?: string;
    actor: string;
  }) => void;
  countActiveItemsForOutlet: (outletId: string, brandId: BrandId) => {
    activeCount: number;
    totalCount: number;
  };
}

export const useOutletAvailabilityStore = create<OutletAvailabilityState>(
  (set, get) => ({
    recordsByOutletItem: INITIAL_OVERRIDES,

    getItemState: (outletId, itemId) => {
      const key = makeAvailabilityKey(outletId, itemId);
      const existing = get().recordsByOutletItem[key];
      if (existing) return existing;

      return {
        outletId,
        itemId,
        isAvailable: true,
        manualStatus: 'in_stock',
        reason: 'Standard outlet availability',
        updatedAt: '2026-12-12T09:00:00+05:30',
        updatedBy: 'System Default (Mock)',
      };
    },

    toggleAvailability: ({ outletId, itemId, reason, actor }) => {
      const current = get().getItemState(outletId, itemId);
      const nextAvailable = !current.isAvailable;
      const nextRecord: OutletItemAvailabilityState = {
        outletId,
        itemId,
        isAvailable: nextAvailable,
        manualStatus: nextAvailable ? 'in_stock' : 'sold_out',
        reason:
          reason?.trim() ||
          (nextAvailable
            ? 'Marked available for this outlet'
            : 'Marked sold out at this outlet'),
        updatedAt: new Date().toISOString(),
        updatedBy: actor,
      };

      const key = makeAvailabilityKey(outletId, itemId);
      set({
        recordsByOutletItem: {
          ...get().recordsByOutletItem,
          [key]: nextRecord,
        },
      });

      return nextRecord;
    },

    setManualStockStatus: ({ outletId, itemId, manualStatus, reason, actor }) => {
      const current = get().getItemState(outletId, itemId);
      const isAvailable = manualStatus !== 'sold_out';
      const nextRecord: OutletItemAvailabilityState = {
        outletId,
        itemId,
        isAvailable,
        manualStatus,
        reason:
          reason?.trim() ||
          (manualStatus === 'low_stock'
            ? 'Manual low-stock alert flagged'
            : manualStatus === 'sold_out'
            ? 'Manual sold-out override'
            : 'Restocked at outlet'),
        updatedAt: new Date().toISOString(),
        updatedBy: actor || current.updatedBy,
      };

      const key = makeAvailabilityKey(outletId, itemId);
      set({
        recordsByOutletItem: {
          ...get().recordsByOutletItem,
          [key]: nextRecord,
        },
      });
    },

    countActiveItemsForOutlet: (outletId, brandId) => {
      const brandItems = MOCK_CATALOG_ITEMS.filter((item) =>
        item.supportedBrands.includes(brandId)
      );
      const activeCount = brandItems.filter(
        (item) => get().getItemState(outletId, item.id).isAvailable
      ).length;
      return { activeCount, totalCount: brandItems.length };
    },
  })
);
