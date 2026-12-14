import type { BrandId } from '@/types/brand';
import type { DayOfWeek, GlobalOffer, GlobalOfferDraft } from '@/types/offers';

interface BackendBrandRef {
  id: string;
  slug: BrandId;
}

const DAY_NUM_TO_KEY: DayOfWeek[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_KEY_TO_NUM: Record<DayOfWeek, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

export function mapBackendOfferToUi(
  row: Record<string, unknown>,
  brandSlugById: Map<string, BrandId>,
  redemptionStats?: { redemptionsCount: number; totalDiscountPaise: number }
): GlobalOffer {
  const brandTargets = (row.brand_targets as Array<{ brand_id: string }> | undefined) ?? [];
  const outletTargets =
    (row.outlet_targets as Array<{ outlet_id: string; target_mode: string }> | undefined) ?? [];
  const productTargets =
    (row.product_targets as Array<{ product_id?: string | null; category_id?: string | null }> | undefined) ??
    [];

  const brandScopeMode = (row.brand_scope_mode as string) || 'all';
  const mappedBrands: BrandId[] =
    brandScopeMode === 'all'
      ? ['tbh', 'bawaal', 'crave-it']
      : Array.from(
          new Set(
            brandTargets
              .map((t) => brandSlugById.get(t.brand_id))
              .filter((s): s is BrandId => Boolean(s))
          )
        );

  const percentageValue = row.percentage_value != null ? Number(row.percentage_value) : undefined;
  const flatPaise = row.flat_amount_paise != null ? Number(row.flat_amount_paise) : undefined;
  const prodPaise = row.product_discount_paise != null ? Number(row.product_discount_paise) : undefined;
  const maxCapPaise = row.max_discount_cap_paise != null ? Number(row.max_discount_cap_paise) : undefined;

  const rawDays = (row.days_of_week as number[] | undefined) ?? [0, 1, 2, 3, 4, 5, 6];
  const daysOfWeek = rawDays
    .map((n) => DAY_NUM_TO_KEY[Number(n)])
    .filter((d): d is DayOfWeek => Boolean(d));

  return {
    id: String(row.id),
    internalCode: String(row.internal_code ?? ''),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    offerType: (row.offer_type as GlobalOffer['offerType']) || 'promo_code',
    status: (row.status as GlobalOffer['status']) || 'draft',
    brandTargeting: {
      mode: brandScopeMode === 'all' ? 'all' : 'specific',
      brandIds: mappedBrands,
    },
    outletTargeting: {
      mode: row.outlet_scope_mode === 'selected' ? 'selected' : 'all_of_selected_brands',
      outletIds: outletTargets
        .filter((t) => t.target_mode === 'include')
        .map((t) => t.outlet_id),
      excludedOutletIds: outletTargets
        .filter((t) => t.target_mode === 'exclude')
        .map((t) => t.outlet_id),
    },
    productTargeting: {
      mode:
        row.product_scope_mode === 'categories'
          ? 'categories'
          : row.product_scope_mode === 'products'
          ? 'dishes'
          : 'all',
      categories: productTargets
        .map((p) => p.category_id)
        .filter((x): x is string => Boolean(x)),
      dishIds: productTargets
        .map((p) => p.product_id)
        .filter((x): x is string => Boolean(x)),
    },
    discountConfig: {
      kind: (row.discount_kind as GlobalOffer['discountConfig']['kind']) || 'percentage',
      percentageValue,
      flatAmount: flatPaise !== undefined ? Math.round(flatPaise / 100) : undefined,
      productDiscountAmount: prodPaise !== undefined ? Math.round(prodPaise / 100) : undefined,
      bogoBuyQty: row.bogo_buy_qty != null ? Number(row.bogo_buy_qty) : undefined,
      bogoGetQty: row.bogo_get_qty != null ? Number(row.bogo_get_qty) : undefined,
      minOrderValue: Math.round(Number(row.min_order_paise ?? 0) / 100),
      maxDiscountCap: maxCapPaise !== undefined ? Math.round(maxCapPaise / 100) : undefined,
      maxTotalRedemptions:
        row.max_total_redemptions != null ? Number(row.max_total_redemptions) : undefined,
      maxRedemptionsPerUser:
        row.max_redemptions_per_user != null ? Number(row.max_redemptions_per_user) : undefined,
      allowStacking: Boolean(row.allow_stacking),
      stackingGroup: (row.stacking_group as string | undefined) || undefined,
    },
    validity: {
      startDate: String(row.start_date ?? ''),
      endDate: String(row.end_date ?? ''),
      startTime: String(row.start_time ?? '09:00'),
      endTime: String(row.end_time ?? '23:30'),
      daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : DAY_NUM_TO_KEY,
    },
    performance: {
      redemptions: redemptionStats?.redemptionsCount ?? 0,
      attributedRevenue: 0,
      totalDiscountGiven: redemptionStats
        ? Math.round(redemptionStats.totalDiscountPaise / 100)
        : 0,
      conversionRate: 0,
      isMockMetrics: true,
    },
    isMockData: true,
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
    updatedBy: 'Central Backend',
  };
}

export function mapDraftToBackendPayload(
  draft: GlobalOfferDraft,
  action: 'draft' | 'save',
  brands: BackendBrandRef[],
  outletBrandById: Map<string, string>,
  categoryBrandById?: Map<string, string>,
  productBrandById?: Map<string, string>
): Record<string, unknown> {
  const brandIdBySlug = new Map(brands.map((b) => [b.slug, b.id]));
  const selectedBrandUuids = draft.brandTargeting.brandIds
    .map((slug) => brandIdBySlug.get(slug))
    .filter((id): id is string => Boolean(id));

  const outletTargets = [
    ...draft.outletTargeting.outletIds.map((outletId) => ({
      outletId,
      brandId: outletBrandById.get(outletId) ?? selectedBrandUuids[0],
      targetMode: 'include',
    })),
    ...draft.outletTargeting.excludedOutletIds.map((outletId) => ({
      outletId,
      brandId: outletBrandById.get(outletId) ?? selectedBrandUuids[0],
      targetMode: 'exclude',
    })),
  ].filter((t) => Boolean(t.brandId));

  const fallbackBrandId = selectedBrandUuids[0] ?? brands[0]?.id;
  const productTargets =
    draft.productTargeting.mode === 'categories'
      ? draft.productTargeting.categories
          .map((categoryId) => ({
            brandId: categoryBrandById?.get(categoryId) ?? fallbackBrandId,
            categoryId,
            targetMode: 'include',
          }))
          .filter((t): t is { brandId: string; categoryId: string; targetMode: string } =>
            Boolean(t.brandId)
          )
      : draft.productTargeting.mode === 'dishes'
      ? draft.productTargeting.dishIds
          .map((productId) => ({
            brandId: productBrandById?.get(productId) ?? fallbackBrandId,
            productId,
            targetMode: 'include',
          }))
          .filter((t): t is { brandId: string; productId: string; targetMode: string } =>
            Boolean(t.brandId)
          )
      : [];

  return {
    internalCode: draft.internalCode,
    name: draft.name,
    description: draft.description,
    offerType: draft.offerType,
    status: action === 'draft' ? 'draft' : draft.status,
    brandScopeMode: draft.brandTargeting.mode === 'all' ? 'all' : 'specific',
    outletScopeMode:
      draft.outletTargeting.mode === 'selected' ? 'selected' : 'all_of_selected_brands',
    productScopeMode:
      draft.productTargeting.mode === 'dishes' ? 'products' : draft.productTargeting.mode,
    discountKind: draft.discountConfig.kind,
    percentageValue: draft.discountConfig.percentageValue ?? null,
    flatAmountPaise:
      draft.discountConfig.flatAmount !== undefined
        ? Math.round(draft.discountConfig.flatAmount * 100)
        : null,
    productDiscountPaise:
      draft.discountConfig.productDiscountAmount !== undefined
        ? Math.round(draft.discountConfig.productDiscountAmount * 100)
        : null,
    bogoBuyQty: draft.discountConfig.bogoBuyQty ?? null,
    bogoGetQty: draft.discountConfig.bogoGetQty ?? null,
    minOrderPaise: Math.round(draft.discountConfig.minOrderValue * 100),
    maxDiscountCapPaise:
      draft.discountConfig.maxDiscountCap !== undefined
        ? Math.round(draft.discountConfig.maxDiscountCap * 100)
        : null,
    maxTotalRedemptions: draft.discountConfig.maxTotalRedemptions ?? null,
    maxRedemptionsPerUser: draft.discountConfig.maxRedemptionsPerUser ?? null,
    allowStacking: draft.discountConfig.allowStacking,
    stackingGroup: draft.discountConfig.stackingGroup ?? null,
    startDate: draft.validity.startDate,
    endDate: draft.validity.endDate,
    startTime: draft.validity.startTime || null,
    endTime: draft.validity.endTime || null,
    daysOfWeek: draft.validity.daysOfWeek.map((d) => DAY_KEY_TO_NUM[d]),
    brandIds: draft.brandTargeting.mode === 'all' ? [] : selectedBrandUuids,
    outletTargets,
    productTargets,
  };
}
