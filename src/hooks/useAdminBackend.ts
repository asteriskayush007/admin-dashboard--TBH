import { useQuery } from '@tanstack/react-query';
import { isCentralApiConfigured } from '@/lib/apiClient';
import { adminBackend } from '@/services/api/adminRepositories';
import { useOutletContextStore } from '@/stores/outletContextStore';
import type { BrandId } from '@/types/brand';

export function useBackendConnectionStatus() {
  return {
    isConnected: isCentralApiConfigured(),
    modeLabel: isCentralApiConfigured()
      ? 'Central Express API Configured'
      : 'Mock Preview (Central API URL Unset)',
  };
}

export function useBackendModuleSnapshot(moduleTitle: string) {
  const brandId = useOutletContextStore((s) => s.selectedBrandId);
  const outletId = useOutletContextStore((s) => s.selectedOutletId);
  const connected = isCentralApiConfigured();

  return useQuery({
    queryKey: ['admin-module', moduleTitle, brandId, outletId],
    enabled: connected && (Boolean(brandId) || moduleTitle === 'Customer Management'),
    queryFn: async () => {
      const b = brandId as BrandId;
      switch (moduleTitle) {
        case 'Menu Management':
          return adminBackend.fetchProducts(b);
        case 'Categories':
          return adminBackend.fetchCategories(b);
        case 'Inventory Management':
          return outletId ? adminBackend.fetchInventory(outletId) : null;
        case 'Reorder Management':
          return outletId ? adminBackend.fetchReorders(outletId) : null;
        case 'Payment Overview':
          return adminBackend.fetchPaymentOverview(b);
        case 'Customer Management':
          return adminBackend.fetchCustomers(b);
        case 'Staff Management':
          return adminBackend.fetchStaff(b);
        case 'Outlet Settings':
          return adminBackend.fetchAuditLogs(b);
        default:
          return null;
      }
    },
    staleTime: 30_000,
  });
}
