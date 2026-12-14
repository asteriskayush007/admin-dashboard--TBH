import { QueryClient } from '@tanstack/react-query';

/**
 * Shared TanStack Query client ready for future API integration.
 * Phase 1 uses static local preview data only (no network requests).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
