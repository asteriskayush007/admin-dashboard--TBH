import type { AdminPermission, AdminRole, AdminUser } from '@/types/auth';
import type { BrandId } from '@/types/brand';

export const ROLE_METADATA: Record<
  AdminRole,
  {
    label: string;
    description: string;
    defaultBrandScopes: BrandId[];
    defaultOutletScopes: string[] | 'all';
  }
> = {
  super_admin: {
    label: 'Super Admin',
    description:
      'Full access to all three brands, brand switching, Global Offers, global settings, users, and permissions.',
    defaultBrandScopes: ['tbh', 'bawaal', 'crave-it'],
    defaultOutletScopes: 'all',
  },
  brand_admin: {
    label: 'Brand Admin',
    description:
      'Manages their assigned brand orders, menu, categories, offers, customers, reports, and primary outlet settings.',
    defaultBrandScopes: ['tbh'],
    defaultOutletScopes: 'all',
  },
  outlet_manager: {
    label: 'Outlet Manager',
    description:
      'Manages assigned brand primary outlet orders, menu availability, sold-out status, and operational workflows.',
    defaultBrandScopes: ['tbh'],
    defaultOutletScopes: 'all',
  },
};

export const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  super_admin: [
    'dashboard:view',
    'brands:manage',
    'orders:manage',
    'menu:manage',
    'availability:manage',
    'offers:manage',
    'payments:view',
    'customers:view',
    'analytics:view',
    'settings:manage',
    'printer:dispatch',
    'auth:manage',
  ],
  brand_admin: [
    'dashboard:view',
    'orders:manage',
    'menu:manage',
    'availability:manage',
    'offers:manage',
    'payments:view',
    'customers:view',
    'analytics:view',
    'settings:manage',
    'printer:dispatch',
  ],
  outlet_manager: [
    'dashboard:view',
    'orders:manage',
    'availability:manage',
    'customers:view',
    'printer:dispatch',
  ],
};

/** Maps legacy role aliases into the canonical 3-role FoodOps Admin matrix. */
export function normalizeAdminRole(rawRole: string | null | undefined): AdminRole {
  const code = String(rawRole || '').trim().toLowerCase();
  if (code === 'super_admin') return 'super_admin';
  if (code === 'brand_admin' || code === 'brand_manager' || code === 'finance_analyst') {
    return 'brand_admin';
  }
  return 'outlet_manager';
}

/**
 * UI-ONLY AUTHORIZATION HELPER.
 * IMPORTANT: Frontend permission checks improve navigation ergonomics only and NEVER
 * replace backend authorization, JWT claims verification, or database RLS policies.
 */
export function hasPermissions(
  user: AdminUser | null | undefined,
  required?: AdminPermission[]
): boolean {
  if (!required || required.length === 0) return true;
  if (!user) return false;
  return required.every((perm) => user.permissions.includes(perm));
}

export function hasAllowedRole(
  user: AdminUser | null | undefined,
  allowedRoles?: AdminRole[]
): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  if (!user) return false;
  return allowedRoles.includes(user.role);
}

export function canAccessBrand(
  user: AdminUser | null | undefined,
  brandId: BrandId
): boolean {
  if (!user) return false;
  return user.brandScopes.includes(brandId);
}

export function canAccessOutlet(
  user: AdminUser | null | undefined,
  outlet: { id: string; brandId: BrandId }
): boolean {
  if (!user) return false;
  if (!user.brandScopes.includes(outlet.brandId)) return false;
  if (user.outletScopes === 'all') return true;
  return user.outletScopes.includes(outlet.id);
}
