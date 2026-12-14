import type { BrandId } from '@/types/brand';

export type AdminRole =
  | 'super_admin'
  | 'brand_admin'
  | 'outlet_manager'
  | 'kitchen_staff'
  | 'offer_manager';

export type AdminPermission =
  | 'dashboard:view'
  | 'brands:manage'
  | 'outlets:manage'
  | 'orders:manage'
  | 'menu:manage'
  | 'availability:manage'
  | 'inventory:manage'
  | 'offers:manage'
  | 'payments:view'
  | 'customers:view'
  | 'analytics:view'
  | 'staff:manage'
  | 'settings:manage'
  | 'printer:dispatch'
  | 'auth:manage';

export type AuthSessionStatus =
  | 'unauthenticated'
  | 'authenticating'
  | 'authenticated'
  | 'expired';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  brandScopes: BrandId[];
  /** Outlet IDs permitted for this user, or 'all' across permitted brands. */
  outletScopes: string[] | 'all';
  permissions: AdminPermission[];
}

/**
 * Client-side session representation.
 * SECURITY NOTE: Never store passwords, PINs, or raw backend secrets in this object
 * or in browser Web Storage. Replace mock metadata with HttpOnly cookies or
 * verified SDK session handles when backend/Supabase integration is added.
 */
export interface AuthSession {
  user: AdminUser;
  issuedAt: string;
  expiresAt: string;
  rememberSession: boolean;
  isMockPreview: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberSession: boolean;
  /** Optional preview role used strictly by the mock UI adapter. */
  previewRole?: AdminRole;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
  confirmPassword: string;
}

export interface AuthServiceResult {
  message: string;
}

export interface AuthService {
  readonly providerName: string;
  readonly isMock: boolean;
  login(input: LoginRequest): Promise<AuthSession>;
  logout(): Promise<void>;
  getPersistedSession(): AuthSession | null;
  requestPasswordReset(input: ForgotPasswordRequest): Promise<AuthServiceResult>;
  resetPassword(input: ResetPasswordRequest): Promise<AuthServiceResult>;
}
