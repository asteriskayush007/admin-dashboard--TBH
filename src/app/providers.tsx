import React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { useTheme } from '@/hooks/useTheme';
import { PwaStatusBanner } from '@/components/common/PwaStatusBar';
import { Toaster } from '@/components/ui/toaster';

interface AppProvidersProps {
  children: React.ReactNode;
}

function ThemeSynchronizer({ children }: { children: React.ReactNode }) {
  useTheme();
  return (
    <>
      <PwaStatusBanner />
      {children}
      <Toaster />
    </>
  );
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSynchronizer>{children}</ThemeSynchronizer>
    </QueryClientProvider>
  );
}
