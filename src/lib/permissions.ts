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
    description: 'Full administrative control across TBH, The Bawaal Food, and Crave It.',
    defaultBrandScopes: ['tbh', 'bawaal', 'crave-it'],
    defaultOutletScopes: 'all',
  },
  brand_admin: {
    label: 'Brand Admin',
    description: 'Manages assigned brand catalogs, menus, orders, payments, staff, and analytics.',
    defaultBrandScopes: ['tbh', 'bawaal'],
    defaultOutletScopes: 'all',
  },
  outlet_manager: {
    label: 'Outlet Manager',
    description: 'Scoped to assigned outlet orders, inventory, Sold Out, customers, and staff.',
    defaultBrandScopes: ['tbh'],
    defaultOutletScopes: [],
  },
  kitchen_staff: {
    label: 'Kitchen Staff',
    description: 'Prep status updates, thermal printer reprints, and outlet-scoped Sold Out toggles.',
    defaultBrandScopes: ['tbh'],
    defaultOutletScopes: [],
  },
  offer_manager: {
    label: 'Offer Manager',
    description: 'Independent cross-brand Global Offers & redemption analytics manager.',
    defaultBrandScopes: ['tbh', 'bawaal', 'crave-it'],
    defaultOutletScopes: 'all',
  },
};

export const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  super_admin: [
    'dashboard:view',
    'brands:manage',
    'outlets:manage',
    'orders:manage',
    'menu:manage',
    'availability:manage',
    'inventory:manage',
    'offers:manage',
    'payments:view',
    'customers:view',
    'analytics:view',
    'staff:manage',
    'settings:manage',
    'printer:dispatch',
    'auth:manage',
  ],
  brand_admin: [
    'dashboard:view',
    'brands:manage',
    'outlets:manage',
    'orders:manage',
    'menu:manage',
    'availability:manage',
    'inventory:manage',
    'offers:manage',
    'payments:view',
    'customers:view',
    'analytics:view',
    'staff:manage',
    'settings:manage',
    'printer:dispatch',
  ],
  outlet_manager: [
    'dashboard:view',
    'outlets:manage',
    'orders:manage',
    'menu:manage',
    'availability:manage',
    'inventory:manage',
    'customers:view',
    'staff:manage',
    'settings:manage',
    'printer:dispatch',
  ],
  kitchen_staff: [
    'dashboard:view',
    'orders:manage',
    'availability:manage',
    'printer:dispatch',
  ],
  offer_manager: [
    'dashboard:view',
    'offers:manage',
    'analytics:view',
  ],
};

/** Maps legacy Phase 1 role aliases into the canonical 5-role Phase 4 matrix. */
export function normalizeAdminRole(rawRole: string | null | undefined): AdminRole {
  const code = String(rawRole || '').trim().toLowerCase();
  if (code === 'super_admin') return 'super_admin';
  if (code === 'brand_admin' || code === 'brand_manager') return 'brand_admin';
  if (code === 'outlet_manager') return 'outlet_manager';
  if (code === 'kitchen_staff') return 'kitchen_staff';
  if (code === 'offer_manager' || code === 'marketing_manager') return 'offer_manager';
  if (code === 'finance_analyst') return 'brand_admin';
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
