import { useQuery } from '@tanstack/react-query';
import { workspaceService } from '@/services/workspace';
import { useAuthStore } from '@/stores/authStore';

export function useWorkspaceDirectory() {
  const user = useAuthStore((s) => s.session?.user);
  const brandScopes = user?.brandScopes ?? [];
  const outletScopes = user?.outletScopes ?? [];

  const brandsQuery = useQuery({
    queryKey: ['workspace', 'brands', user?.id, brandScopes, outletScopes],
    queryFn: () =>
      workspaceService.fetchBrandSummaries(brandScopes, outletScopes),
    enabled: Boolean(user),
    staleTime: 60_000,
  });

  const outletsQuery = useQuery({
    queryKey: ['workspace', 'outlets', user?.id, brandScopes, outletScopes],
    queryFn: () => workspaceService.fetchOutlets(brandScopes, outletScopes),
    enabled: Boolean(user),
    staleTime: 60_000,
  });

  return {
    brands: brandsQuery.data ?? [],
    outlets: outletsQuery.data ?? [],
    isLoading: brandsQuery.isLoading || outletsQuery.isLoading,
    isRefetching: brandsQuery.isFetching || outletsQuery.isFetching,
    refetchAll: async () => {
      await Promise.all([brandsQuery.refetch(), outletsQuery.refetch()]);
    },
  };
}
