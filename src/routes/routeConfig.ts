import {
  Activity,
  Ban,
  BarChart3,
  ClipboardList,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  RefreshCw,
  Settings,
  ShieldCheck,
  Tag,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type { NavGroup } from '@/types/navigation';

export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Outlet Workspace',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        path: '/',
        icon: LayoutDashboard,
        requiredPermission: 'dashboard:view',
      },
      {
        id: 'orders',
        label: 'Order Management',
        path: '/orders',
        icon: ClipboardList,
        requiredPermission: 'orders:manage',
      },
      {
        id: 'menu',
        label: 'Menu Management',
        path: '/menu',
        icon: UtensilsCrossed,
        requiredPermission: 'menu:manage',
      },
      {
        id: 'categories',
        label: 'Categories',
        path: '/categories',
        icon: FolderTree,
        requiredPermission: 'menu:manage',
      },
      {
        id: 'sold-out',
        label: 'Sold Out Management',
        path: '/sold-out',
        icon: Ban,
        requiredPermission: 'availability:manage',
      },
      {
        id: 'reorder',
        label: 'Reorder Management',
        path: '/reorder',
        icon: RefreshCw,
        requiredPermission: 'availability:manage',
      },
      {
        id: 'payments',
        label: 'Payment Overview',
        path: '/payments',
        icon: CreditCard,
        requiredPermission: 'payments:view',
      },
      {
        id: 'customers',
        label: 'Customer Management',
        path: '/customers',
        icon: Users,
        requiredPermission: 'customers:view',
      },
      {
        id: 'analytics',
        label: 'Reports & Analytics',
        path: '/analytics',
        icon: BarChart3,
        requiredPermission: 'analytics:view',
      },
      {
        id: 'settings',
        label: 'Outlet Settings',
        path: '/settings',
        icon: Settings,
        requiredPermission: 'settings:manage',
      },
    ],
  },
  {
    label: 'Independent Modules',
    items: [
      {
        id: 'offers',
        label: 'Global Offers',
        path: '/offers',
        icon: Tag,
        badge: 'Global',
        requiredPermission: 'offers:manage',
      },
    ],
  },
  {
    label: 'Access & System',
    items: [
      {
        id: 'auth',
        label: 'Access Control',
        path: '/auth',
        icon: ShieldCheck,
        requiredPermission: 'auth:manage',
      },
      {
        id: 'integration-status',
        label: 'Integration Status',
        path: '/integration-status',
        icon: Activity,
        badge: 'Demo',
      },
    ],
  },
];
