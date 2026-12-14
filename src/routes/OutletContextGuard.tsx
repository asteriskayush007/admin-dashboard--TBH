import type React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { canAccessBrand, canAccessOutlet } from '@/lib/permissions';
import { useAuthStore } from '@/stores/authStore';
import { useOutletContextStore } from '@/stores/outletContextStore';

interface OutletContextGuardProps {
  children?: React.ReactNode;
}

/**
 * Ensures a permitted brand (and optional outlet) context is selected before
 * rendering brand/outlet dashboard routes. Global Offers deliberately bypasses this guard.
 */
export function OutletContextGuard({ children }: OutletContextGuardProps) {
  const user = useAuthStore((s) => s.session?.user);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);

  const hasValidBrand =
    selectedBrandId !== null && canAccessBrand(user, selectedBrandId);

  const hasValidOutletIfChosen =
    !selectedOutletId ||
    (selectedBrandId !== null &&
      canAccessOutlet(user, { id: selectedOutletId, brandId: selectedBrandId }));

  if (!hasValidBrand || !hasValidOutletIfChosen) {
    return <Navigate to="/select-workspace" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
