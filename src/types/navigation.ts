import type { LucideIcon } from 'lucide-react';
import type { AdminPermission } from '@/types/auth';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  badge?: string;
  requiredPermission?: AdminPermission;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}
