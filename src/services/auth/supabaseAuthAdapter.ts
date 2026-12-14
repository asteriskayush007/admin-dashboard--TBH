import {
  apiClient,
  CentralApiError,
  isCentralApiConfigured,
} from '@/lib/apiClient';
import {
  normalizeAdminRole,
  ROLE_METADATA,
  ROLE_PERMISSIONS,
} from '@/lib/permissions';
import {
  isSupabaseConfigured,
  SupabaseHttpError,
  supabaseFetch,
  supabaseRest,
} from '@/lib/supabaseClient';
import { AuthServiceError } from '@/services/auth/authService';
import type {
  AdminPermission,
  AdminUser,
  AuthService,
  AuthServiceResult,
  AuthSession,
  ForgotPasswordRequest,
  LoginRequest,
  ResetPasswordRequest,
} from '@/types/auth';
import type { BrandId } from '@/types/brand';

const SUPABASE_SESSION_META_KEY = 'tbh_admin_supabase_session_v1';
const SUPABASE_ACCESS_TOKEN_KEY = 'tbh_admin_supabase_token_v1';

interface GoTrueTokenResponse {
  access_token: string;
  expires_in: number;
  user: {
    id: string;
    email?: string;
  };
}

interface DbProfileRow {
  id: string;
  email: string;
  full_name: string;
}

interface DbAssignmentRow {
  brand_id: string | null;
  outlet_id: string | null;
  roles: {
    code: string;
    role_permissions?: Array<{ permission_code: AdminPermission }>;
  } | null;
}

interface CentralMeResponse {
  userId: string;
  email: string | null;
  profile: { full_name?: string; email?: string } | null;
  roles: string[];
  permissions: AdminPermission[];
  assignments: Array<{
    brand_id: string | null;
    outlet_id: string | null;
    roles?: { code: string } | null;
  }>;
}

interface CentralAdminLoginResponse {
  accessToken: string;
  expiresIn: number;
  authMode: 'env_admin' | 'supabase';
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    brandScopes?: BrandId[];
    outletScopes?: string[] | 'all';
    assignments?: Array<{
      brand_id: string | null;
      outlet_id: string | null;
      roles?: { code: string } | null;
    }>;
    permissions?: AdminPermission[];
  };
}

interface DbBrandRow {
  id: string;
  slug: BrandId;
}

const ALL_BRAND_SLUGS: BrandId[] = ['tbh', 'bawaal', 'crave-it'];

async function resolveAuthoritativeOperator(
  accessToken: string,
  userId: string,
  emailFallback: string
): Promise<AdminUser> {
  // Prefer Central Express API `/api/v1/auth/me` for unified server RBAC resolution
  if (isCentralApiConfigured()) {
    try {
      const me = await apiClient.get<CentralMeResponse>('/api/v1/auth/me', accessToken);
      const assignments = me.assignments ?? [];
      if (assignments.length === 0) {
        throw new AuthServiceError(
          'UNAUTHORIZED',
          'No active admin role assignments exist for this account.'
        );
      }

      const primaryRole = normalizeAdminRole(me.roles?.[0] ?? assignments[0]?.roles?.code);
      const hasGlobalBrandScope = assignments.some((a) => a.brand_id === null);

      let brandScopes: BrandId[] = ALL_BRAND_SLUGS;
      if (!hasGlobalBrandScope) {
        const brands = await apiClient
          .get<DbBrandRow[]>('/api/v1/brands', accessToken)
          .catch(() => [] as DbBrandRow[]);
        const brandMap = new Map(brands.map((b) => [b.id, b.slug]));
        brandScopes = Array.from(
          new Set(
            assignments
              .map((a) => (a.brand_id ? brandMap.get(a.brand_id) : null))
              .filter((s): s is BrandId => Boolean(s))
          )
        );
      }

      const hasAllOutlets = assignments.some((a) => a.outlet_id === null);
      const outletScopes: string[] | 'all' = hasAllOutlets
        ? 'all'
        : assignments.map((a) => a.outlet_id).filter((id): id is string => Boolean(id));

      const serverPermissions =
        me.permissions && me.permissions.length > 0
          ? me.permissions
          : ROLE_PERMISSIONS[primaryRole];

      return {
        id: me.userId || userId,
        email: me.profile?.email || me.email || emailFallback,
        fullName:
          me.profile?.full_name || ROLE_METADATA[primaryRole]?.label || 'Admin Operator',
        role: primaryRole,
        brandScopes,
        outletScopes,
        permissions: serverPermissions,
      };
    } catch (err) {
      if (err instanceof AuthServiceError) throw err;
      if (err instanceof CentralApiError && (err.status === 401 || err.status === 403)) {
        throw new AuthServiceError('UNAUTHORIZED', err.message);
      }
      if (accessToken.startsWith('fop_adm.')) {
        throw new AuthServiceError(
          'NETWORK_ERROR',
          'Central Express server is offline. Start backend on port 5001 to verify session.'
        );
      }
      // If Central Express is offline locally for a Supabase JWT, fall back to direct Supabase RLS resolution
    }
  }

  const [profiles, assignments, brands] = await Promise.all([
    supabaseRest<DbProfileRow[]>(
      `user_profiles?id=eq.${encodeURIComponent(userId)}&select=id,email,full_name`,
      accessToken
    ),
    supabaseRest<DbAssignmentRow[]>(
      `user_assignments?user_id=eq.${encodeURIComponent(userId)}&is_active=eq.true&select=brand_id,outlet_id,roles(code,role_permissions(permission_code))`,
      accessToken
    ),
    supabaseRest<DbBrandRow[]>('brands?select=id,slug', accessToken),
  ]);

  if (assignments.length === 0) {
    throw new AuthServiceError(
      'UNAUTHORIZED',
      'No active admin role assignments exist for this account.'
    );
  }

  const primaryRole = normalizeAdminRole(assignments.find((a) => a.roles?.code)?.roles?.code);
  const brandSlugMap = new Map(brands.map((b) => [b.id, b.slug]));
  const hasGlobalBrandScope = assignments.some((a) => a.brand_id === null);

  const brandScopes: BrandId[] = hasGlobalBrandScope
    ? ALL_BRAND_SLUGS
    : Array.from(
        new Set(
          assignments
            .map((a) => (a.brand_id ? brandSlugMap.get(a.brand_id) : null))
            .filter((s): s is BrandId => Boolean(s))
        )
      );

  const hasAllOutletsInScope = assignments.some((a) => a.outlet_id === null);
  const outletScopes: string[] | 'all' = hasAllOutletsInScope
    ? 'all'
    : assignments.map((a) => a.outlet_id).filter((id): id is string => Boolean(id));

  const dbPermissions = Array.from(
    new Set(
      assignments.flatMap(
        (a) => a.roles?.role_permissions?.map((rp) => rp.permission_code) ?? []
      )
    )
  );

  const profile = profiles[0];
  return {
    id: userId,
    email: profile?.email ?? emailFallback,
    fullName: profile?.full_name || ROLE_METADATA[primaryRole]?.label || 'Admin',
    role: primaryRole,
    brandScopes,
    outletScopes,
    permissions: dbPermissions.length > 0 ? dbPermissions : ROLE_PERMISSIONS[primaryRole],
  };
}

function writeSessionState(session: AuthSession, accessToken: string): void {
  clearSessionState();
  const target = session.rememberSession
    ? window.localStorage
    : window.sessionStorage;
  target.setItem(SUPABASE_SESSION_META_KEY, JSON.stringify(session));
  target.setItem(SUPABASE_ACCESS_TOKEN_KEY, accessToken);
}

function clearSessionState(): void {
  window.localStorage.removeItem(SUPABASE_SESSION_META_KEY);
  window.localStorage.removeItem(SUPABASE_ACCESS_TOKEN_KEY);
  window.sessionStorage.removeItem(SUPABASE_SESSION_META_KEY);
  window.sessionStorage.removeItem(SUPABASE_ACCESS_TOKEN_KEY);
}

export function getStoredSupabaseAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    window.sessionStorage.getItem(SUPABASE_ACCESS_TOKEN_KEY) ??
    window.localStorage.getItem(SUPABASE_ACCESS_TOKEN_KEY)
  );
}

/**
 * Production Supabase Authentication Adapter.
 * Resolves authoritative RBAC roles, permissions, and brand/outlet scopes
 * directly from PostgreSQL RLS tables — never trusts frontend role choices.
 */
export class SupabaseAuthAdapter implements AuthService {
  readonly providerName = 'SupabaseAuthAdapter (PostgreSQL RBAC)';
  readonly isMock = false;

  async login(input: LoginRequest): Promise<AuthSession> {
    const normalizedEmail = input.email.trim().toLowerCase();

    // 1. Prefer Central Express Server login (supports live .env Admin credentials + Supabase fallback)
    if (isCentralApiConfigured()) {
      try {
        const res = await apiClient.post<CentralAdminLoginResponse>(
          '/api/v1/auth/admin/login',
          {
            email: normalizedEmail,
            password: input.password,
            rememberSession: input.rememberSession,
          },
          null
        );

        const role = normalizeAdminRole(res.user.role);
        let user: AdminUser;

        if (res.authMode === 'env_admin') {
          user = {
            id: res.user.id || 'env-super-admin',
            email: res.user.email || normalizedEmail,
            fullName: res.user.fullName || 'FoodOps Super Admin',
            role,
            brandScopes: res.user.brandScopes ?? ALL_BRAND_SLUGS,
            outletScopes: res.user.outletScopes ?? 'all',
            permissions: res.user.permissions ?? ROLE_PERMISSIONS[role],
          };
        } else {
          user = await resolveAuthoritativeOperator(
            res.accessToken,
            res.user.id,
            res.user.email ?? normalizedEmail
          );
        }

        const now = Date.now();
        const session: AuthSession = {
          user,
          issuedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + res.expiresIn * 1000).toISOString(),
          rememberSession: input.rememberSession,
          isMockPreview: false,
        };

        writeSessionState(session, res.accessToken);
        return session;
      } catch (err) {
        if (err instanceof AuthServiceError) throw err;
        if (err instanceof CentralApiError) {
          if (err.status === 401 || err.status === 400) {
            throw new AuthServiceError('INVALID_CREDENTIALS', err.message);
          }
          if (err.status === 403) {
            throw new AuthServiceError('UNAUTHORIZED', err.message);
          }
          if (err.status !== 0) {
            throw new AuthServiceError('NETWORK_ERROR', err.message);
          }
        }
        // Only fall through to direct Supabase Auth if Express server itself is unreachable (status === 0)
        if (!isSupabaseConfigured()) {
          throw new AuthServiceError(
            'NETWORK_ERROR',
            'Unable to reach Central Backend API on port 5001.'
          );
        }
      }
    }

    try {
      const authRes = await supabaseFetch<GoTrueTokenResponse>(
        '/auth/v1/token?grant_type=password',
        {
          method: 'POST',
          body: {
            email: normalizedEmail,
            password: input.password,
          },
        }
      );

      const accessToken = authRes.access_token;
      const userId = authRes.user.id;

      const user = await resolveAuthoritativeOperator(
        accessToken,
        userId,
        authRes.user.email ?? normalizedEmail
      );

      const now = Date.now();
      const session: AuthSession = {
        user,
        issuedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + authRes.expires_in * 1000).toISOString(),
        rememberSession: input.rememberSession,
        isMockPreview: false,
      };

      writeSessionState(session, accessToken);
      return session;
    } catch (err) {
      if (err instanceof AuthServiceError) throw err;
      if (err instanceof SupabaseHttpError) {
        throw new AuthServiceError('INVALID_CREDENTIALS', err.message);
      }
      throw new AuthServiceError(
        'NETWORK_ERROR',
        'Unable to sign in with Supabase Auth.'
      );
    }
  }

  /** Re-validates stored JWT & refreshes server-assigned roles/permissions after reload. */
  async refreshServerSession(): Promise<AuthSession | null> {
    const token = getStoredSupabaseAccessToken();
    const existing = this.getPersistedSession();
    if (!token || !existing) return null;

    const user = await resolveAuthoritativeOperator(
      token,
      existing.user.id,
      existing.user.email
    );
    const updated: AuthSession = { ...existing, user };
    writeSessionState(updated, token);
    return updated;
  }

  async logout(): Promise<void> {
    const token = getStoredSupabaseAccessToken();
    try {
      if (token && !token.startsWith('fop_adm.') && isSupabaseConfigured()) {
        await supabaseFetch('/auth/v1/logout', {
          method: 'POST',
          accessToken: token,
        });
      }
    } catch {
      // Clear local session regardless of remote token expiry
    } finally {
      clearSessionState();
    }
  }

  getPersistedSession(): AuthSession | null {
    if (typeof window === 'undefined') return null;
    const raw =
      window.sessionStorage.getItem(SUPABASE_SESSION_META_KEY) ??
      window.localStorage.getItem(SUPABASE_SESSION_META_KEY);
    if (!raw) return null;

    try {
      return JSON.parse(raw) as AuthSession;
    } catch {
      clearSessionState();
      return null;
    }
  }

  async requestPasswordReset(
    input: ForgotPasswordRequest
  ): Promise<AuthServiceResult> {
    await supabaseFetch('/auth/v1/recover', {
      method: 'POST',
      body: { email: input.email.trim().toLowerCase() },
    });
    return {
      message: 'Password reset instructions have been sent if the account exists.',
    };
  }

  async resetPassword(input: ResetPasswordRequest): Promise<AuthServiceResult> {
    const token = getStoredSupabaseAccessToken() || input.token;
    await supabaseFetch('/auth/v1/user', {
      method: 'PATCH',
      accessToken: token,
      body: { password: input.password },
    });
    return {
      message: 'Your password has been updated securely.',
    };
  }
}
