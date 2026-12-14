import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';
import { toast } from '@/stores/toastStore';
import type { BrandId } from '@/types/brand';
import type { ManualStockStatus } from '@/types/inventory';
import type { OfferStatus } from '@/types/offers';
import type { OrderStatus } from '@/types/orders';

function showMutationError(actionLabel: string, err: unknown) {
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  toast.error(`${actionLabel} Failed`, message);
}

export function useCategoryMutations(brandSlug: BrandId | null) {
  const qc = useQueryClient();

  const createCategory = useMutation({
    mutationFn: (payload: {
      name: string;
      slug: string;
      sortOrder: number;
      imageUrl?: string | null;
      isActive: boolean;
    }) => apiClient.post('/api/v1/admin/categories', { brandSlug, ...payload }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'categories', brandSlug] });
      toast.success('Category Created', 'Saved cleanly to PostgreSQL.');
    },
    onError: (err) => showMutationError('Create Category', err),
  });

  const updateCategory = useMutation({
    mutationFn: ({
      categoryId,
      patch,
    }: {
      categoryId: string;
      patch: Partial<{
        name: string;
        slug: string;
        sortOrder: number;
        imageUrl: string | null;
        isActive: boolean;
      }>;
    }) => apiClient.patch(`/api/v1/admin/categories/${encodeURIComponent(categoryId)}`, patch),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'categories', brandSlug] });
      toast.success('Category Updated', 'Changes saved.');
    },
    onError: (err) => showMutationError('Update Category', err),
  });

  const archiveCategory = useMutation({
    mutationFn: (categoryId: string) =>
      apiClient.delete(`/api/v1/admin/categories/${encodeURIComponent(categoryId)}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'categories', brandSlug] });
      toast.success('Category Archived', 'Hidden from active brand menus.');
    },
    onError: (err) => showMutationError('Archive Category', err),
  });

  return { createCategory, updateCategory, archiveCategory };
}

export function useProductMutations(brandSlug: BrandId | null) {
  const qc = useQueryClient();

  const createProduct = useMutation({
    mutationFn: (payload: {
      categoryId: string;
      sku: string;
      name: string;
      description: string;
      isVeg: boolean;
      imageUrl?: string | null;
      prepTimeMins: number;
      isBestseller: boolean;
      isChefSpecial: boolean;
      isSpicy: boolean;
      variants: Array<{
        portionKey: 'half' | 'full' | 'single';
        label: string;
        pricePaise: number;
        originalPricePaise?: number | null;
        isDefault: boolean;
      }>;
      addonGroupIds?: string[];
    }) => apiClient.post('/api/v1/admin/products', { brandSlug, ...payload }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'products', brandSlug] });
      toast.success('Product Added', 'Dish & price variants saved to database.');
    },
    onError: (err) => showMutationError('Add Product', err),
  });

  const updateProduct = useMutation({
    mutationFn: ({
      productId,
      patch,
    }: {
      productId: string;
      patch: Record<string, unknown>;
    }) => apiClient.patch(`/api/v1/admin/products/${encodeURIComponent(productId)}`, patch),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'products', brandSlug] });
      toast.success('Product Updated', 'Catalog changes persisted.');
    },
    onError: (err) => showMutationError('Update Product', err),
  });

  const archiveProduct = useMutation({
    mutationFn: (productId: string) =>
      apiClient.delete(`/api/v1/admin/products/${encodeURIComponent(productId)}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'products', brandSlug] });
      toast.success('Product Archived', 'Removed from customer storefront.');
    },
    onError: (err) => showMutationError('Archive Product', err),
  });

  const updateVariantPrice = useMutation({
    mutationFn: ({
      variantId,
      pricePaise,
      label,
    }: {
      variantId: string;
      pricePaise: number;
      label?: string;
    }) =>
      apiClient.patch(`/api/v1/admin/variants/${encodeURIComponent(variantId)}`, {
        pricePaise,
        ...(label ? { label } : {}),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'products', brandSlug] });
      toast.success('Price Updated', 'Variant pricing saved.');
    },
    onError: (err) => showMutationError('Price Update', err),
  });

  return { createProduct, updateProduct, archiveProduct, updateVariantPrice };
}

export function useAddonMutations(brandSlug: BrandId | null) {
  const qc = useQueryClient();

  const createAddonGroup = useMutation({
    mutationFn: (payload: {
      name: string;
      minSelect: number;
      maxSelect: number;
      isRequired: boolean;
    }) => apiClient.post('/api/v1/admin/addon-groups', { brandSlug, ...payload }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'addons', brandSlug] });
      toast.success('Add-on Group Created');
    },
    onError: (err) => showMutationError('Create Add-on Group', err),
  });

  const createAddon = useMutation({
    mutationFn: (payload: {
      addonGroupId: string;
      name: string;
      pricePaise: number;
      isVeg: boolean;
    }) => apiClient.post('/api/v1/admin/addons', { brandSlug, ...payload }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'addons', brandSlug] });
      toast.success('Add-on Added');
    },
    onError: (err) => showMutationError('Add Add-on', err),
  });

  const deleteAddon = useMutation({
    mutationFn: (addonId: string) =>
      apiClient.delete(`/api/v1/admin/addons/${encodeURIComponent(addonId)}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'addons', brandSlug] });
      toast.success('Add-on Removed');
    },
    onError: (err) => showMutationError('Remove Add-on', err),
  });

  return { createAddonGroup, createAddon, deleteAddon };
}

export function useInventoryMutations(outletId: string | null) {
  const qc = useQueryClient();

  const toggleSoldOut = useMutation({
    mutationFn: (payload: {
      productId: string;
      isAvailable: boolean;
      manualStatus: ManualStockStatus;
      reason?: string;
    }) =>
      apiClient.post(`/api/v1/inventory/outlets/${encodeURIComponent(outletId!)}/sold-out`, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'availability', outletId] });
      void qc.invalidateQueries({ queryKey: ['admin', 'sold-out-history', outletId] });
      toast.success('Outlet Availability Updated');
    },
    onError: (err) => showMutationError('Sold Out Update', err),
  });

  const createInventoryItem = useMutation({
    mutationFn: (payload: {
      sku: string;
      name: string;
      unit: string;
      currentQty: number;
      reorderThreshold: number;
    }) => apiClient.post(`/api/v1/inventory/outlets/${encodeURIComponent(outletId!)}/items`, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'inventory', outletId] });
      toast.success('Ingredient Added');
    },
    onError: (err) => showMutationError('Add Inventory Item', err),
  });

  const updateStock = useMutation({
    mutationFn: ({
      itemId,
      currentQty,
      reorderThreshold,
      restocked,
    }: {
      itemId: string;
      currentQty?: number;
      reorderThreshold?: number;
      restocked?: boolean;
    }) =>
      apiClient.patch(`/api/v1/inventory/items/${encodeURIComponent(itemId)}`, {
        currentQty,
        reorderThreshold,
        restocked,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'inventory', outletId] });
      toast.success('Stock Updated');
    },
    onError: (err) => showMutationError('Update Stock', err),
  });

  const createReorder = useMutation({
    mutationFn: (payload: { inventoryItemId: string; requestedQty: number; notes?: string }) =>
      apiClient.post(
        `/api/v1/inventory/outlets/${encodeURIComponent(outletId!)}/reorders`,
        payload
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'reorders', outletId] });
      toast.success('Reorder Requested');
    },
    onError: (err) => showMutationError('Create Reorder', err),
  });

  return { toggleSoldOut, createInventoryItem, updateStock, createReorder };
}

export function useOrderMutations(brandSlug: BrandId | null, outletId: string | null) {
  const qc = useQueryClient();

  const transitionStatus = useMutation({
    mutationFn: ({
      orderId,
      nextStatus,
      note,
    }: {
      orderId: string;
      nextStatus: OrderStatus;
      note?: string;
    }) =>
      apiClient.post(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/transition`, {
        nextStatus,
        note,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'orders', brandSlug, outletId] });
      toast.success('Order Status Updated', 'Validated by server state machine.');
    },
    onError: (err) => showMutationError('Order Status Update', err),
  });

  const reprintReceipt = useMutation({
    mutationFn: (orderId: string) =>
      apiClient.post(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/reprint`, {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'orders', brandSlug, outletId] });
      toast.success('Reprint Queued', 'Thermal receipt pushed to outlet printer.');
    },
    onError: (err) => showMutationError('Printer Reprint', err),
  });

  return { transitionStatus, reprintReceipt };
}

export function useGlobalOfferMutations() {
  const qc = useQueryClient();

  const createOffer = useMutation({
    mutationFn: (payload: Record<string, unknown>) => apiClient.post('/api/v1/offers', payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'global-offers'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'offer-redemptions-summary'] });
      toast.success('Global Offer Created', 'Saved via central backend.');
    },
    onError: (err) => showMutationError('Create Offer', err),
  });

  const updateOffer = useMutation({
    mutationFn: ({ offerId, payload }: { offerId: string; payload: Record<string, unknown> }) =>
      apiClient.patch(`/api/v1/offers/${encodeURIComponent(offerId)}`, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'global-offers'] });
      toast.success('Global Offer Updated');
    },
    onError: (err) => showMutationError('Update Offer', err),
  });

  const updateOfferStatus = useMutation({
    mutationFn: ({ offerId, status }: { offerId: string; status: OfferStatus }) =>
      apiClient.patch(`/api/v1/offers/${encodeURIComponent(offerId)}/status`, { status }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'global-offers'] });
      toast.success('Offer Status Updated');
    },
    onError: (err) => showMutationError('Offer Status', err),
  });

  return { createOffer, updateOffer, updateOfferStatus };
}

export function useStaffMutations(brandSlug: BrandId | null, outletId: string | null) {
  const qc = useQueryClient();

  const createStaff = useMutation({
    mutationFn: (payload: {
      outletId: string;
      fullName: string;
      phone?: string;
      designation: string;
      shiftLabel: string;
      isActive: boolean;
    }) => apiClient.post('/api/v1/admin/staff', { brandSlug, ...payload }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'staff', brandSlug, outletId] });
      toast.success('Staff Member Added');
    },
    onError: (err) => showMutationError('Add Staff', err),
  });

  const toggleStaffActive = useMutation({
    mutationFn: ({ staffId, isActive }: { staffId: string; isActive: boolean }) =>
      apiClient.patch(`/api/v1/admin/staff/${encodeURIComponent(staffId)}`, { isActive }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'staff', brandSlug, outletId] });
      toast.success('Staff Status Updated');
    },
    onError: (err) => showMutationError('Update Staff', err),
  });

  return { createStaff, toggleStaffActive };
}

export function useOutletSettingsMutation(outletId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiClient.patch(`/api/v1/admin/outlets/${encodeURIComponent(outletId!)}/settings`, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', 'outlets'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
      toast.success('Outlet Settings Saved');
    },
    onError: (err) => showMutationError('Save Settings', err),
  });
}

export function useCreateOutletMutation(brandSlug: BrandId | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      code: string;
      name: string;
      addressLine?: string;
      zone?: string;
      city?: string;
      pincode?: string;
      deliveryRadiusKm?: number;
      supportsTakeaway?: boolean;
      supportsDelivery?: boolean;
    }) => apiClient.post('/api/v1/admin/outlets', { brandSlug, ...payload }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', 'outlets'] });
      void qc.invalidateQueries({ queryKey: ['workspace', 'brands'] });
      toast.success('Outlet Created', 'Initialized with full brand menu availability.');
    },
    onError: (err) => showMutationError('Create Outlet', err),
  });
}
