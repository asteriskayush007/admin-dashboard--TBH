import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { BrandId } from '@/types/brand';
import type { RecentOutletEntry } from '@/types/workspace';

export interface OutletSelectionPayload {
  brandId: BrandId;
  brandName: string;
  outletId: string;
  outletName: string;
}

interface OutletContextState {
  selectedBrandId: BrandId | null;
  selectedOutletId: string | null;
  selectedBrandName: string | null;
  selectedOutletName: string | null;
  lastSelectedOutlet: RecentOutletEntry | null;
  recentOutlets: RecentOutletEntry[];
  selectBrand: (brandId: BrandId, brandName: string) => void;
  selectOutlet: (payload: OutletSelectionPayload) => void;
  switchBrand: (brandId: BrandId, brandName: string) => void;
  switchOutlet: (payload: OutletSelectionPayload) => void;
  clearActiveOutlet: () => void;
  clearContext: () => void;
}

const MAX_RECENT_OUTLETS = 5;

function recordRecentOutlet(
  existing: RecentOutletEntry[],
  payload: OutletSelectionPayload
): { entry: RecentOutletEntry; nextRecent: RecentOutletEntry[] } {
  const entry: RecentOutletEntry = {
    ...payload,
    accessedAt: new Date().toISOString(),
  };

  const deduplicated = existing.filter(
    (item) => item.outletId !== payload.outletId
  );

  return {
    entry,
    nextRecent: [entry, ...deduplicated].slice(0, MAX_RECENT_OUTLETS),
  };
}

/**
 * Isolated Outlet Context Store.
 * Tracks active Brand + Outlet workspace selection and recently accessed outlets.
 * NOTE: Global Offers intentionally stays independent of this store's selectedOutletId.
 */
export const useOutletContextStore = create<OutletContextState>()(
  persist(
    (set, get) => ({
      selectedBrandId: null,
      selectedOutletId: null,
      selectedBrandName: null,
      selectedOutletName: null,
      lastSelectedOutlet: null,
      recentOutlets: [],

      selectBrand: (brandId, brandName) => {
        const currentOutletMatches = get().selectedBrandId === brandId;
        set({
          selectedBrandId: brandId,
          selectedBrandName: brandName,
          selectedOutletId: currentOutletMatches ? get().selectedOutletId : null,
          selectedOutletName: currentOutletMatches ? get().selectedOutletName : null,
        });
      },

      selectOutlet: (payload) => {
        const { entry, nextRecent } = recordRecentOutlet(
          get().recentOutlets,
          payload
        );
        set({
          selectedBrandId: payload.brandId,
          selectedBrandName: payload.brandName,
          selectedOutletId: payload.outletId,
          selectedOutletName: payload.outletName,
          lastSelectedOutlet: entry,
          recentOutlets: nextRecent,
        });
      },

      switchBrand: (brandId, brandName) => {
        set({
          selectedBrandId: brandId,
          selectedBrandName: brandName,
          selectedOutletId: null,
          selectedOutletName: null,
        });
      },

      switchOutlet: (payload) => {
        const { entry, nextRecent } = recordRecentOutlet(
          get().recentOutlets,
          payload
        );
        set({
          selectedBrandId: payload.brandId,
          selectedBrandName: payload.brandName,
          selectedOutletId: payload.outletId,
          selectedOutletName: payload.outletName,
          lastSelectedOutlet: entry,
          recentOutlets: nextRecent,
        });
      },

      clearActiveOutlet: () => {
        set({
          selectedOutletId: null,
          selectedOutletName: null,
        });
      },

      clearContext: () => {
        set({
          selectedBrandId: null,
          selectedBrandName: null,
          selectedOutletId: null,
          selectedOutletName: null,
        });
      },
    }),
    {
      name: 'tbh_admin_outlet_context_v1',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
