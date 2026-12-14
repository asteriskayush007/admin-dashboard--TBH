import { mapDraftToBackendPayload } from '@/features/offers/offerApiMapper';
import { apiClient, isCentralApiConfigured } from '@/lib/apiClient';
import type { BrandId } from '@/types/brand';
import type { GlobalOffer, GlobalOfferDraft, OfferStatus } from '@/types/offers';
import type { OrderStatus } from '@/types/orders';
import type { ManualStockStatus } from '@/types/inventory';

/**
 * Centralized Admin Backend Repositories (Modules 1-15).
 * Routes ALL privileged operations exclusively through the Central Express API
 * (`VITE_CENTRAL_API_URL`) instead of direct frontend database writes or RPCs.
 */

export interface BackendCategoryRecord {
  id: string;
  brand_id: string;
  slug: string;
  name: string;
  sort_order: number;
  is_active: boolean;
}

export interface BackendProductRecord {
  id: string;
  brand_id: string;
  category_id: string;
  sku: string;
  name: string;
  is_veg: boolean;
  prep_time_mins: number;
  is_archived: boolean;
}

export interface BackendInventoryRecord {
  id: string;
  brand_id: string;
  outlet_id: string;
  sku: string;
  name: string;
  unit: string;
  current_qty: number;
  reorder_threshold: number;
}

export interface BackendReorderRecord {
  id: string;
  brand_id: string;
  outlet_id: string;
  inventory_item_id: string;
  requested_qty: number;
  status: string;
  created_at: string;
}

export interface BackendPaymentConfigRecord {
  id: string;
  brand_id: string;
  provider: string;
  public_key_id: string;
  cod_enabled: boolean;
  upi_enabled: boolean;
  card_enabled: boolean;
  is_live_mode: boolean;
  is_active: boolean;
}

export interface BackendPaymentTxRecord {
  id: string;
  order_id: string;
  brand_id: string;
  provider: string;
  amount_paise: number;
  status: string;
  signature_verified: boolean;
  created_at: string;
}

export interface BackendRefundRecord {
  id: string;
  order_id: string;
  amount_paise: number;
  reason: string;
  status: string;
  created_at: string;
}

export interface BackendCustomerRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
}

export interface BackendStaffRecord {
  id: string;
  brand_id: string;
  outlet_id: string;
  full_name: string;
  designation: string;
  shift_label: string;
  is_active: boolean;
}

export interface BackendAuditLogRecord {
  id: string;
  actor_user_id: string | null;
  action: string;
  target_table: string;
  target_id: string;
  brand_id: string | null;
  created_at: string;
}

export const adminBackend = {
  isConnected: () => isCentralApiConfigured(),

  async fetchOrders(brandSlug: BrandId) {
    if (!isCentralApiConfigured()) return null;
    return apiClient.get<Array<Record<string, unknown>>>(
      `/api/v1/admin/orders?brandSlug=${encodeURIComponent(brandSlug)}`
    );
  },

  async transitionOrderStatus(orderId: string, nextStatus: OrderStatus, note?: string) {
    if (!isCentralApiConfigured()) return null;
    return apiClient.post(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/transition`, {
      nextStatus,
      note: note ?? '',
    });
  },

  async fetchCategories(brandSlug: BrandId) {
    if (!isCentralApiConfigured()) return null;
    return apiClient.get<BackendCategoryRecord[]>(
      `/api/v1/admin/categories?brandSlug=${encodeURIComponent(brandSlug)}`
    );
  },

  async fetchProducts(brandSlug: BrandId) {
    if (!isCentralApiConfigured()) return null;
    return apiClient.get<BackendProductRecord[]>(
      `/api/v1/admin/products?brandSlug=${encodeURIComponent(brandSlug)}`
    );
  },

  async fetchInventory(outletId: string) {
    if (!isCentralApiConfigured() || !outletId) return null;
    return apiClient.get<BackendInventoryRecord[]>(
      `/api/v1/inventory/outlets/${encodeURIComponent(outletId)}/items`
    );
  },

  async fetchReorders(outletId: string) {
    if (!isCentralApiConfigured() || !outletId) return null;
    return apiClient.get<BackendReorderRecord[]>(
      `/api/v1/inventory/outlets/${encodeURIComponent(outletId)}/reorders`
    );
  },

  async setProductAvailability(params: {
    outletId: string;
    productId: string;
    isAvailable: boolean;
    manualStatus: ManualStockStatus;
    reason?: string;
  }) {
    if (!isCentralApiConfigured()) return null;
    return apiClient.post(
      `/api/v1/inventory/outlets/${encodeURIComponent(params.outletId)}/sold-out`,
      {
        productId: params.productId,
        isAvailable: params.isAvailable,
        manualStatus: params.manualStatus,
        reason: params.reason ?? '',
      }
    );
  },

  async fetchPaymentOverview(brandSlug: BrandId) {
    if (!isCentralApiConfigured()) return null;
    return apiClient.get<{
      configs: BackendPaymentConfigRecord[];
      transactions: BackendPaymentTxRecord[];
      refunds: BackendRefundRecord[];
    }>(`/api/v1/admin/payments?brandSlug=${encodeURIComponent(brandSlug)}`);
  },

  async fetchCustomers(brandSlug?: BrandId | null) {
    if (!isCentralApiConfigured()) return null;
    const qs = brandSlug ? `?brandSlug=${encodeURIComponent(brandSlug)}` : '';
    return apiClient.get<BackendCustomerRecord[]>(`/api/v1/admin/customers${qs}`);
  },

  async fetchStaff(brandSlug: BrandId) {
    if (!isCentralApiConfigured()) return null;
    return apiClient.get<BackendStaffRecord[]>(
      `/api/v1/admin/staff?brandSlug=${encodeURIComponent(brandSlug)}`
    );
  },

  async fetchGlobalOffers() {
    if (!isCentralApiConfigured()) return null;
    return apiClient.get<Array<GlobalOffer & Record<string, unknown>>>('/api/v1/offers');
  },

  async createGlobalOffer(draft: GlobalOfferDraft) {
    if (!isCentralApiConfigured()) return null;
    const [brands, outlets] = await Promise.all([
      apiClient.get<Array<{ id: string; slug: BrandId }>>('/api/v1/brands'),
      apiClient.get<Array<{ id: string; brand_id: string }>>('/api/v1/outlets'),
    ]);
    const outletBrandById = new Map(outlets.map((o) => [o.id, o.brand_id]));
    const payload = mapDraftToBackendPayload(draft, 'save', brands, outletBrandById);
    return apiClient.post('/api/v1/offers', payload);
  },

  async updateGlobalOfferStatus(offerId: string, status: OfferStatus) {
    if (!isCentralApiConfigured()) return null;
    return apiClient.patch(`/api/v1/offers/${encodeURIComponent(offerId)}/status`, { status });
  },

  async fetchAuditLogs(brandSlug?: BrandId | null) {
    if (!isCentralApiConfigured()) return null;
    const qs = brandSlug ? `?brandSlug=${encodeURIComponent(brandSlug)}` : '';
    return apiClient.get<BackendAuditLogRecord[]>(`/api/v1/admin/audit-logs${qs}`);
  },
};
