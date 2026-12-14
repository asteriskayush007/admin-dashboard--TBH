import { create } from 'zustand';
import { MOCK_GLOBAL_OFFERS } from '@/services/offers/mockOffersData';
import { isOfferDateExpired } from '@/services/offers/offerRules';
import type { GlobalOffer, GlobalOfferDraft, OfferStatus } from '@/types/offers';

interface GlobalOffersState {
  offers: GlobalOffer[];
  createOffer: (draft: GlobalOfferDraft, actor: string) => GlobalOffer;
  updateOffer: (
    id: string,
    draft: GlobalOfferDraft,
    actor: string
  ) => { ok: boolean; message: string };
  duplicateOffer: (id: string, actor: string) => GlobalOffer | null;
  pauseOffer: (id: string, actor: string) => { ok: boolean; message: string };
  resumeOffer: (id: string, actor: string) => { ok: boolean; message: string };
  archiveOffer: (id: string, actor: string) => { ok: boolean; message: string };
}

function resolveEffectiveStatus(
  requestedStatus: OfferStatus,
  endDate: string
): OfferStatus {
  // Business Rule #6: Expired dates cannot be stored as active/scheduled valid offers.
  if (
    (requestedStatus === 'active' || requestedStatus === 'scheduled') &&
    isOfferDateExpired(endDate)
  ) {
    return 'expired';
  }
  return requestedStatus;
}

/**
 * Isolated Global Offers Store (Mock UI Preview).
 * Operates independently of outletContextStore.selectedOutletId.
 */
export const useGlobalOffersStore = create<GlobalOffersState>((set, get) => ({
  offers: MOCK_GLOBAL_OFFERS,

  createOffer: (draft, actor) => {
    const newOffer: GlobalOffer = {
      ...draft,
      id: `MOCK-OFF-${Date.now().toString(36).toUpperCase()}`,
      status: resolveEffectiveStatus(draft.status, draft.validity.endDate),
      performance: {
        redemptions: 0,
        attributedRevenue: 0,
        totalDiscountGiven: 0,
        conversionRate: 0,
        isMockMetrics: true,
      },
      updatedAt: new Date().toISOString(),
      updatedBy: actor,
      isMockData: true,
    };

    set({ offers: [newOffer, ...get().offers] });
    return newOffer;
  },

  updateOffer: (id, draft, actor) => {
    const existing = get().offers.find((o) => o.id === id);
    if (!existing) {
      return { ok: false, message: 'Offer record not found.' };
    }

    const nextStatus = resolveEffectiveStatus(
      draft.status,
      draft.validity.endDate
    );

    set({
      offers: get().offers.map((offer) =>
        offer.id === id
          ? {
              ...offer,
              ...draft,
              status: nextStatus,
              updatedAt: new Date().toISOString(),
              updatedBy: actor,
            }
          : offer
      ),
    });

    return {
      ok: true,
      message:
        nextStatus === 'expired' && draft.status !== 'expired'
          ? 'Saved as Expired because the end date is in the past.'
          : `Updated offer "${draft.name}".`,
    };
  },

  duplicateOffer: (id, actor) => {
    const source = get().offers.find((o) => o.id === id);
    if (!source) return null;

    const copyOffer: GlobalOffer = {
      ...source,
      id: `MOCK-OFF-COPY-${Date.now().toString(36).toUpperCase()}`,
      name: `${source.name} (Copy)`,
      internalCode: `${source.internalCode}_COPY`,
      status: 'draft',
      performance: {
        redemptions: 0,
        attributedRevenue: 0,
        totalDiscountGiven: 0,
        conversionRate: 0,
        isMockMetrics: true,
      },
      updatedAt: new Date().toISOString(),
      updatedBy: actor,
      isMockData: true,
    };

    set({ offers: [copyOffer, ...get().offers] });
    return copyOffer;
  },

  pauseOffer: (id, actor) => {
    const existing = get().offers.find((o) => o.id === id);
    if (!existing) return { ok: false, message: 'Offer not found.' };

    if (existing.status === 'expired' || existing.status === 'archived') {
      return {
        ok: false,
        message: 'Expired or archived offers cannot be paused.',
      };
    }

    set({
      offers: get().offers.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'paused',
              updatedAt: new Date().toISOString(),
              updatedBy: actor,
            }
          : o
      ),
    });
    return { ok: true, message: `Paused "${existing.name}".` };
  },

  resumeOffer: (id, actor) => {
    const existing = get().offers.find((o) => o.id === id);
    if (!existing) return { ok: false, message: 'Offer not found.' };

    if (
      existing.status === 'expired' ||
      isOfferDateExpired(existing.validity.endDate)
    ) {
      return {
        ok: false,
        message:
          'Expired offers cannot be considered valid or resumed. Extend the end date first.',
      };
    }

    set({
      offers: get().offers.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'active',
              updatedAt: new Date().toISOString(),
              updatedBy: actor,
            }
          : o
      ),
    });
    return { ok: true, message: `Resumed "${existing.name}".` };
  },

  archiveOffer: (id, actor) => {
    const existing = get().offers.find((o) => o.id === id);
    if (!existing) return { ok: false, message: 'Offer not found.' };

    set({
      offers: get().offers.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'archived',
              updatedAt: new Date().toISOString(),
              updatedBy: actor,
            }
          : o
      ),
    });
    return { ok: true, message: `Archived "${existing.name}".` };
  },
}));
