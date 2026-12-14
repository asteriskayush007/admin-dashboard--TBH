import type { BrandId } from '@/types/brand';

export type OfferStatus =
  | 'active'
  | 'scheduled'
  | 'paused'
  | 'expired'
  | 'draft'
  | 'archived';

export type OfferType =
  | 'promo_code'
  | 'flash_deal'
  | 'combo_bogo'
  | 'loyalty_milestone'
  | 'brand_campaign';

export type DiscountKind =
  | 'percentage'
  | 'flat'
  | 'bogo'
  | 'product_specific';

export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type BrandTargetingMode = 'all' | 'specific';
export type OutletTargetingMode = 'all_of_selected_brands' | 'selected';
export type ProductTargetingMode = 'all' | 'categories' | 'dishes';

export interface OfferBrandTargeting {
  mode: BrandTargetingMode;
  brandIds: BrandId[];
}

export interface OfferOutletTargeting {
  mode: OutletTargetingMode;
  outletIds: string[];
  excludedOutletIds: string[];
}

export interface OfferProductTargeting {
  mode: ProductTargetingMode;
  categories: string[];
  dishIds: string[];
}

export interface OfferDiscountConfig {
  kind: DiscountKind;
  percentageValue?: number;
  flatAmount?: number;
  productDiscountAmount?: number;
  bogoBuyQty?: number;
  bogoGetQty?: number;
  minOrderValue: number;
  maxDiscountCap?: number;
  maxTotalRedemptions?: number;
  maxRedemptionsPerUser?: number;
  allowStacking: boolean;
  stackingGroup?: string;
}

export interface OfferValidity {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  daysOfWeek: DayOfWeek[];
}

export interface OfferPerformanceMetrics {
  redemptions: number;
  attributedRevenue: number;
  totalDiscountGiven: number;
  conversionRate: number;
  isMockMetrics: true;
}

export interface GlobalOffer {
  id: string;
  name: string;
  description: string;
  internalCode: string;
  offerType: OfferType;
  status: OfferStatus;
  brandTargeting: OfferBrandTargeting;
  outletTargeting: OfferOutletTargeting;
  productTargeting: OfferProductTargeting;
  discountConfig: OfferDiscountConfig;
  validity: OfferValidity;
  performance: OfferPerformanceMetrics;
  updatedAt: string;
  updatedBy: string;
  isMockData: true;
}

export type GlobalOfferDraft = Omit<
  GlobalOffer,
  'id' | 'performance' | 'updatedAt' | 'updatedBy' | 'isMockData'
>;
