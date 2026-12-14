import { useQuery } from '@tanstack/react-query';
import { apiClient, isCentralApiConfigured } from '@/lib/apiClient';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { useAuthStore } from '@/stores/authStore';
import type { BrandId } from '@/types/brand';
import type { GlobalOffer } from '@/types/offers';

export interface AdminCategoryItem {
  id: string;
  brand_id: string;
  slug: string;
  name: string;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface AdminVariantItem {
  id: string;
  product_id: string;
  brand_id: string;
  portion_key: 'half' | 'full' | 'single';
  label: string;
  price_paise: number;
  original_price_paise: number | null;
  is_default: boolean;
  is_active: boolean;
}

export interface AdminProductItem {
  id: string;
  brand_id: string;
  category_id: string;
  sku: string;
  name: string;
  description: string;
  is_veg: boolean;
  image_url: string | null;
  prep_time_mins: number;
  is_bestseller: boolean;
  is_chef_special: boolean;
  is_spicy: boolean;
  is_archived: boolean;
  variants: AdminVariantItem[];
  addon_group_ids: string[];
}

export interface AdminAddonGroupItem {
  id: string;
  brand_id: string;
  name: string;
  min_select: number;
  max_select: number;
  is_required: boolean;
}

export interface AdminAddonItem {
  id: string;
  addon_group_id: string;
  brand_id: string;
  name: string;
  price_paise: number;
  is_veg: boolean;
  is_active: boolean;
}

export interface AdminInventoryItem {
  id: string;
  brand_id: string;
  outlet_id: string;
  sku: string;
  name: string;
  unit: string;
  current_qty: number;
  reorder_threshold: number;
  last_restocked_at?: string;
}

export interface AdminReorderItem {
  id: string;
  brand_id: string;
  outlet_id: string;
  inventory_item_id: string;
  requested_qty: number;
  status: string;
  notes: string;
  created_at: string;
}

export interface SoldOutHistoryRow {
  id: string;
  outlet_id: string;
  product_id: string;
  previous_available: boolean | null;
  new_available: boolean;
  manual_status: string;
  reason: string;
  changed_at: string;
}

export interface AdminBackendOrder {
  id: string;
  order_number: string;
  brand_id: string;
  outlet_id: string;
  customer_id: string | null;
  address_snapshot?: {
    recipientName?: string;
    recipientPhone?: string;
    recipientEmail?: string;
    area?: string;
    city?: string;
    addressLine?: string;
    piiMasked?: boolean;
  };
  fulfillment_type: 'takeaway' | 'delivery';
  takeaway_slot?: string | null;
  delivery_instruction?: string | null;
  subtotal_paise: number;
  tax_paise: number;
  delivery_charge_paise: number;
  discount_paise: number;
  total_paise: number;
  payment_method: string;
  payment_status: 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded' | 'partially_refunded';
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'out_for_delivery' | 'delivered' | 'cancelled';
  placed_at: string;
  order_items?: Array<{
    id: string;
    product_name_snapshot: string;
    portion_snapshot: string;
    unit_price_paise: number;
    quantity: number;
    line_total_paise: number;
  }>;
  order_status_history?: Array<{
    id?: string;
    from_status?: string | null;
    to_status: string;
    note?: string;
    created_at?: string;
  }>;
  printer_job?: {
    id: string;
    status: string;
    attempts: number;
    last_error?: string | null;
    printed_at?: string | null;
  } | null;
}

export interface AdminPaymentsOverviewResponse {
  configs: Array<{
    id: string;
    brand_id: string;
    provider: string;
    public_key_id: string;
    cod_enabled: boolean;
    upi_enabled: boolean;
    card_enabled: boolean;
    is_live_mode: boolean;
    is_active: boolean;
  }>;
  transactions: Array<{
    id: string;
    order_id: string;
    brand_id: string;
    outlet_id: string;
    provider: string;
    provider_order_id?: string | null;
    provider_payment_id?: string | null;
    amount_paise: number;
    status: string;
    signature_verified: boolean;
    created_at: string;
  }>;
  refunds: Array<{
    id: string;
    order_id: string;
    brand_id: string;
    amount_paise: number;
    reason: string;
    status: string;
    created_at: string;
  }>;
}

export interface AdminSalesReportResponse {
  summary: {
    totalOrders: number;
    paidOrders: number;
    cancelledOrders: number;
    totalRevenuePaise: number;
    averageOrderValuePaise: number;
  };
  byBrand: Array<{
    brandId: string;
    brandSlug: BrandId;
    brandName: string;
    ordersCount: number;
    revenuePaise: number;
  }>;
  byOutlet: Array<{
    outletId: string;
    outletName: string;
    brandId: string;
    ordersCount: number;
    revenuePaise: number;
  }>;
  byDate: Array<{
    date: string;
    ordersCount: number;
    revenuePaise: number;
  }>;
}

export interface AdminStaffMember {
  id: string;
  brand_id: string;
  outlet_id: string;
  full_name: string;
  phone: string;
  designation: string;
  shift_label: string;
  is_active: boolean;
}

export interface AdminOfferRedemptionSummary {
  totalRedemptions: number;
  totalDiscountPaise: number;
  byOffer: Array<{
    offerId: string;
    internalCode: string;
    name: string;
    status: string;
    redemptionsCount: number;
    totalDiscountPaise: number;
  }>;
  recentRedemptions: Array<{
    id: string;
    offer_id: string;
    order_id: string;
    discount_paise: number;
    redeemed_at: string;
  }>;
}

export function isBackendOperational(): boolean {
  return isCentralApiConfigured() && isSupabaseConfigured();
}

export function useAdminCategoriesQuery(brandSlug: BrandId | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'categories', brandSlug],
    enabled: Boolean(brandSlug) && isCentralApiConfigured() && !isMock,
    queryFn: () =>
      apiClient.get<AdminCategoryItem[]>(
        `/api/v1/admin/categories?brandSlug=${encodeURIComponent(brandSlug!)}`
      ),
  });
}

export function useAdminProductsQuery(brandSlug: BrandId | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'products', brandSlug],
    enabled: Boolean(brandSlug) && isCentralApiConfigured() && !isMock,
    queryFn: () =>
      apiClient.get<AdminProductItem[]>(
        `/api/v1/admin/products?brandSlug=${encodeURIComponent(brandSlug!)}`
      ),
  });
}

export function useAdminAddonsQuery(brandSlug: BrandId | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'addons', brandSlug],
    enabled: Boolean(brandSlug) && isCentralApiConfigured() && !isMock,
    queryFn: () =>
      apiClient.get<{ addonGroups: AdminAddonGroupItem[]; addons: AdminAddonItem[] }>(
        `/api/v1/admin/addons?brandSlug=${encodeURIComponent(brandSlug!)}`
      ),
  });
}

export function useOutletInventoryQuery(outletId: string | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'inventory', outletId],
    enabled: Boolean(outletId) && isCentralApiConfigured() && !isMock,
    queryFn: () =>
      apiClient.get<AdminInventoryItem[]>(
        `/api/v1/inventory/outlets/${encodeURIComponent(outletId!)}/items`
      ),
  });
}

export function useOutletReordersQuery(outletId: string | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'reorders', outletId],
    enabled: Boolean(outletId) && isCentralApiConfigured() && !isMock,
    queryFn: () =>
      apiClient.get<AdminReorderItem[]>(
        `/api/v1/inventory/outlets/${encodeURIComponent(outletId!)}/reorders`
      ),
  });
}

export function useOutletAvailabilityQuery(outletId: string | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'availability', outletId],
    enabled: Boolean(outletId) && isCentralApiConfigured() && !isMock,
    queryFn: () =>
      apiClient.get<{
        outletId: string;
        brandId: string;
        availability: Array<{
          outlet_id: string;
          product_id: string;
          is_available: boolean;
          manual_status: 'in_stock' | 'low_stock' | 'sold_out';
          reason: string;
          updated_at: string;
        }>;
      }>(`/api/v1/inventory/outlets/${encodeURIComponent(outletId!)}/availability`),
  });
}

export function useSoldOutHistoryQuery(outletId: string | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'sold-out-history', outletId],
    enabled: Boolean(outletId) && isCentralApiConfigured() && !isMock,
    queryFn: () =>
      apiClient.get<SoldOutHistoryRow[]>(
        `/api/v1/inventory/outlets/${encodeURIComponent(outletId!)}/sold-out-history`
      ),
  });
}

export function useAdminOrdersQuery(brandSlug: BrandId | null, outletId: string | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'orders', brandSlug, outletId],
    enabled: Boolean(brandSlug) && isCentralApiConfigured() && !isMock,
    queryFn: () => {
      const qs = new URLSearchParams({ brandSlug: brandSlug! });
      if (outletId) qs.set('outletId', outletId);
      return apiClient.get<AdminBackendOrder[]>(`/api/v1/admin/orders?${qs.toString()}`);
    },
    refetchInterval: 15_000,
  });
}

export function useGlobalOffersQuery() {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'global-offers'],
    enabled: isCentralApiConfigured() && !isMock,
    queryFn: () => apiClient.get<Array<GlobalOffer & Record<string, unknown>>>('/api/v1/offers'),
  });
}

export function useOfferRedemptionsSummaryQuery() {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'offer-redemptions-summary'],
    enabled: isCentralApiConfigured() && !isMock,
    queryFn: () => apiClient.get<AdminOfferRedemptionSummary>('/api/v1/offers/analytics/summary'),
  });
}

export function useAdminPaymentsQuery(brandSlug: BrandId | null, outletId: string | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'payments', brandSlug, outletId],
    enabled: isCentralApiConfigured() && !isMock,
    queryFn: () => {
      const qs = new URLSearchParams();
      if (brandSlug) qs.set('brandSlug', brandSlug);
      if (outletId) qs.set('outletId', outletId);
      return apiClient.get<AdminPaymentsOverviewResponse>(`/api/v1/admin/payments?${qs.toString()}`);
    },
  });
}

export function useSalesReportQuery(
  brandSlug: BrandId | null,
  outletId: string | null,
  dateRange?: { from?: string; to?: string }
) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'sales-report', brandSlug, outletId, dateRange?.from, dateRange?.to],
    enabled: isCentralApiConfigured() && !isMock,
    queryFn: () => {
      const qs = new URLSearchParams();
      if (brandSlug) qs.set('brandSlug', brandSlug);
      if (outletId) qs.set('outletId', outletId);
      if (dateRange?.from) qs.set('from', `${dateRange.from}T00:00:00.000Z`);
      if (dateRange?.to) qs.set('to', `${dateRange.to}T23:59:59.999Z`);
      return apiClient.get<AdminSalesReportResponse>(`/api/v1/admin/reports/sales?${qs.toString()}`);
    },
  });
}

export function useAdminStaffQuery(brandSlug: BrandId | null, outletId: string | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'staff', brandSlug, outletId],
    enabled: Boolean(brandSlug) && isCentralApiConfigured() && !isMock,
    queryFn: () => {
      const qs = new URLSearchParams({ brandSlug: brandSlug! });
      if (outletId) qs.set('outletId', outletId);
      return apiClient.get<AdminStaffMember[]>(`/api/v1/admin/staff?${qs.toString()}`);
    },
  });
}

export function useAdminCustomersQuery() {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'customers'],
    enabled: isCentralApiConfigured() && !isMock,
    queryFn: () =>
      apiClient.get<
        Array<{
          id: string;
          full_name: string;
          phone: string;
          email: string | null;
          is_active: boolean;
          created_at: string;
        }>
      >('/api/v1/admin/customers'),
  });
}

export function useAuditLogsQuery(brandId: string | null) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  return useQuery({
    queryKey: ['admin', 'audit-logs', brandId],
    enabled: isCentralApiConfigured() && !isMock,
    queryFn: () => {
      const qs = brandId ? `?brandId=${encodeURIComponent(brandId)}` : '';
      return apiClient.get<
        Array<{
          id: string;
          action: string;
          target_table: string;
          target_id: string;
          actor_role_snapshot?: string;
          created_at: string;
        }>
      >(`/api/v1/admin/audit-logs${qs}`);
    },
  });
}
