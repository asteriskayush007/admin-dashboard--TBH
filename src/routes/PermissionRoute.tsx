import type React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { hasAllowedRole, hasPermissions } from '@/lib/permissions';
import { useAuthStore } from '@/stores/authStore';
import type { AdminPermission, AdminRole } from '@/types/auth';

interface PermissionRouteProps {
  requiredPermissions?: AdminPermission[];
  allowedRoles?: AdminRole[];
  children?: React.ReactNode;
}

/**
 * Permission-aware route foundation.
 * NOTE: Enforces UI navigation boundaries only. Real multi-brand and RBAC
 * authorization must always be enforced on the backend API / database layer.
 */
export function PermissionRoute({
  requiredPermissions,
  allowedRoles,
  children,
}: PermissionRouteProps) {
  const location = useLocation();
  const user = useAuthStore((s) => s.session?.user);

  const permitted =
    hasPermissions(user, requiredPermissions) &&
    hasAllowedRole(user, allowedRoles);

  if (!permitted) {
    return (
      <Navigate
        to="/unauthorized"
        replace
        state={{
          from: location.pathname,
          requiredPermissions,
          allowedRoles,
        }}
      />
    );
  }

  return children ? <>{children}</> : <Outlet />;
}
