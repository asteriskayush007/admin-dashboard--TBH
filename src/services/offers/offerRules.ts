import { BRAND_LIST } from '@/lib/brands';
import { MOCK_CATALOG_ITEMS } from '@/services/inventory/mockCatalogAvailability';
import { MOCK_WORKSPACE_OUTLETS } from '@/services/workspace/mockWorkspaceData';
import type { BrandId } from '@/types/brand';
import type {
  DayOfWeek,
  DiscountKind,
  GlobalOffer,
  GlobalOfferDraft,
  OfferStatus,
  OfferType,
} from '@/types/offers';

export const OFFER_TYPE_LABELS: Record<OfferType, string> = {
  promo_code: 'Promo Code Campaign',
  flash_deal: 'Time-Window Flash Deal',
  combo_bogo: 'Buy One Get One (BOGO)',
  loyalty_milestone: 'Loyalty Milestone',
  brand_campaign: 'Brand-Wide Campaign',
};

export const DISCOUNT_KIND_LABELS: Record<DiscountKind, string> = {
  percentage: 'Percentage Discount',
  flat: 'Flat Discount (₹)',
  bogo: 'Buy One Get One',
  product_specific: 'Product-Specific Discount',
};

export const OFFER_STATUS_META: Record<
  OfferStatus,
  {
    label: string;
    variant: 'success' | 'info' | 'warning' | 'destructive' | 'outline' | 'secondary';
  }
> = {
  active: { label: 'Active', variant: 'success' },
  scheduled: { label: 'Scheduled', variant: 'info' },
  paused: { label: 'Paused', variant: 'warning' },
  expired: { label: 'Expired', variant: 'destructive' },
  draft: { label: 'Draft', variant: 'outline' },
  archived: { label: 'Archived', variant: 'secondary' },
};

export const DAYS_OF_WEEK: Array<{ id: DayOfWeek; short: string; label: string }> = [
  { id: 'mon', short: 'Mon', label: 'Monday' },
  { id: 'tue', short: 'Tue', label: 'Tuesday' },
  { id: 'wed', short: 'Wed', label: 'Wednesday' },
  { id: 'thu', short: 'Thu', label: 'Thursday' },
  { id: 'fri', short: 'Fri', label: 'Friday' },
  { id: 'sat', short: 'Sat', label: 'Saturday' },
  { id: 'sun', short: 'Sun', label: 'Sunday' },
];

/**
 * Business Rule #6: Expired offers must never be considered valid.
 */
export function isOfferDateExpired(
  endDate: string,
  referenceDate: Date = new Date()
): boolean {
  if (!endDate) return false;
  const todayStr = referenceDate.toISOString().slice(0, 10);
  return endDate < todayStr;
}

export function isOfferEffectivelyValid(offer: Pick<GlobalOffer, 'status' | 'validity'>): boolean {
  if (offer.status === 'expired' || offer.status === 'archived' || offer.status === 'draft') {
    return false;
  }
  return !isOfferDateExpired(offer.validity.endDate);
}

/**
 * Business Rule #4: Filter outlet & dish selections whenever brand targeting
 * narrows so an offer never unintentionally impacts another brand.
 */
export function reconcileTargetingForBrands(
  brandIds: BrandId[],
  outletIds: string[],
  excludedOutletIds: string[],
  dishIds: string[],
  categories: string[],
  validSets?: {
    validOutletIds?: Set<string>;
    validDishIds?: Set<string>;
    validCategoryIds?: Set<string>;
  }
) {
  const validOutletSet =
    validSets?.validOutletIds ??
    new Set(
      MOCK_WORKSPACE_OUTLETS.filter((o) => brandIds.includes(o.brandId)).map(
        (o) => o.id
      )
    );
  const validItems = MOCK_CATALOG_ITEMS.filter((item) =>
    item.supportedBrands.some((b) => brandIds.includes(b))
  );
  const validDishSet = validSets?.validDishIds ?? new Set(validItems.map((i) => i.id));
  const validCatSet =
    validSets?.validCategoryIds ?? new Set(validItems.map((i) => i.category));

  return {
    outletIds: outletIds.filter((id) => validOutletSet.has(id)),
    excludedOutletIds: excludedOutletIds.filter((id) => validOutletSet.has(id)),
    dishIds: dishIds.filter((id) => validDishSet.has(id)),
    categories: categories.filter((c) => validCatSet.has(c)),
  };
}

export function formatDiscountSummary(
  config: GlobalOfferDraft['discountConfig']
): string {
  switch (config.kind) {
    case 'percentage': {
      const pct = config.percentageValue ?? 0;
      const cap = config.maxDiscountCap ? ` up to ₹${config.maxDiscountCap}` : '';
      return `${pct}% off${cap}`;
    }
    case 'flat':
      return `Flat ₹${config.flatAmount ?? 0} off`;
    case 'bogo':
      return `Buy ${config.bogoBuyQty ?? 1} Get ${config.bogoGetQty ?? 1} Free`;
    case 'product_specific':
      return `₹${config.productDiscountAmount ?? 0} off targeted item(s)`;
  }
}

export function formatBrandTargetingSummary(
  targeting: GlobalOfferDraft['brandTargeting']
): string {
  if (
    targeting.mode === 'all' ||
    targeting.brandIds.length === BRAND_LIST.length
  ) {
    return 'All 3 Brands (TBH, The Bawaal Food, Crave It)';
  }
  return targeting.brandIds
    .map((id) => BRAND_LIST.find((b) => b.id === id)?.shortName ?? id)
    .join(', ');
}
