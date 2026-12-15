import { useEffect } from 'react';
import type React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useWorkspaceDirectory } from '@/hooks/useWorkspaceDirectory';
import { canAccessBrand, canAccessOutlet } from '@/lib/permissions';
import { getPrimaryOutletForBrand } from '@/lib/primaryOutlet';
import { useAuthStore } from '@/stores/authStore';
import { useOutletContextStore } from '@/stores/outletContextStore';

interface OutletContextGuardProps {
  children?: React.ReactNode;
}

/**
 * Ensures a permitted brand (and primary outlet) context is selected before
 * rendering brand dashboard routes. Global Offers deliberately bypasses this guard.
 */
export function OutletContextGuard({ children }: OutletContextGuardProps) {
  const user = useAuthStore((s) => s.session?.user);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedBrandName = useOutletContextStore((s) => s.selectedBrandName);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectOutlet = useOutletContextStore((s) => s.selectOutlet);
  const { outlets } = useWorkspaceDirectory();

  const hasValidBrand =
    selectedBrandId !== null && canAccessBrand(user, selectedBrandId);

  const hasValidOutletIfChosen =
    !selectedOutletId ||
    (selectedBrandId !== null &&
      canAccessOutlet(user, { id: selectedOutletId, brandId: selectedBrandId }));

  useEffect(() => {
    if (!hasValidBrand || !selectedBrandId || selectedOutletId) {
      return;
    }
    const primary = getPrimaryOutletForBrand(outlets, selectedBrandId);
    if (primary) {
      selectOutlet({
        brandId: selectedBrandId,
        brandName: selectedBrandName ?? primary.brand.name,
        outletId: primary.outlet.id,
        outletName: primary.outlet.name,
      });
    }
  }, [
    hasValidBrand,
    selectedBrandId,
    selectedBrandName,
    selectedOutletId,
    outlets,
    selectOutlet,
  ]);

  if (!hasValidBrand || !hasValidOutletIfChosen) {
    return <Navigate to="/select-workspace" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
