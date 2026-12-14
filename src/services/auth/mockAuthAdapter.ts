import { ROLE_METADATA, ROLE_PERMISSIONS } from '@/lib/permissions';
import { AuthServiceError } from '@/services/auth/authService';
import type {
  AdminRole,
  AdminUser,
  AuthService,
  AuthServiceResult,
  AuthSession,
  ForgotPasswordRequest,
  LoginRequest,
  ResetPasswordRequest,
} from '@/types/auth';

/**
 * CLEARLY MARKED MOCK AUTHENTICATION ADAPTER
 * ---------------------------------------------------------------------------
 * Used strictly for frontend UI & routing architecture preview before backend
 * or Supabase integration is connected.
 *
 * SECURITY GUARANTEES:
 * - Zero production credentials exist in source code.
 * - Passwords are NEVER written to localStorage, sessionStorage, or cookies.
 * - Client-side role metadata is UI-only and never substitutes for server auth.
 */

const SESSION_STORAGE_KEY = 'tbh_admin_mock_session_v1';
const SIMULATED_DELAY_MS = 550;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function deriveRoleFromEmail(email: string, overrideRole?: AdminRole): AdminRole {
  if (overrideRole) return overrideRole;
  const localPart = email.split('@')[0]?.toLowerCase() ?? '';
  if (localPart.includes('kitchen')) return 'kitchen_staff';
  if (localPart.includes('offer')) return 'offer_manager';
  if (localPart.includes('outlet')) return 'outlet_manager';
  if (localPart.includes('brand')) return 'brand_admin';
  return 'super_admin';
}

function buildDisplayName(email: string, role: AdminRole): string {
  const local = email.split('@')[0] ?? 'operator';
  const cleaned = local
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  return cleaned || `${ROLE_METADATA[role].label} Preview`;
}

function writeSessionMetadata(session: AuthSession): void {
  // Store strictly non-sensitive metadata (no passwords or secrets).
  const serialized = JSON.stringify(session);
  clearSessionMetadata();
  if (session.rememberSession) {
    window.localStorage.setItem(SESSION_STORAGE_KEY, serialized);
  } else {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
  }
}

function clearSessionMetadata(): void {
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

function readSessionMetadata(): AuthSession | null {
  const raw =
    window.sessionStorage.getItem(SESSION_STORAGE_KEY) ??
    window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.user?.id || !parsed?.expiresAt) {
      clearSessionMetadata();
      return null;
    }
    return parsed;
  } catch {
    clearSessionMetadata();
    return null;
  }
}

export class MockAuthAdapter implements AuthService {
  readonly providerName = 'MockAuthAdapter (Frontend Preview Only)';
  readonly isMock = true;

  async login(input: LoginRequest): Promise<AuthSession> {
    await delay(SIMULATED_DELAY_MS);

    const normalizedEmail = input.email.trim().toLowerCase();

    // Deterministic preview triggers for testing error states without real auth.
    if (normalizedEmail.startsWith('locked@')) {
      throw new AuthServiceError(
        'ACCOUNT_DISABLED',
        'Preview account is suspended. Contact a Super Admin or use another preview email.'
      );
    }

    if (normalizedEmail.startsWith('error@') || input.password === 'fail-login') {
      throw new AuthServiceError(
        'INVALID_CREDENTIALS',
        'Invalid email or password (simulated mock adapter rejection).'
      );
    }

    if (!normalizedEmail || input.password.length < 8) {
      throw new AuthServiceError(
        'INVALID_CREDENTIALS',
        'Provide a valid email and at least 8 characters to start a mock preview session.'
      );
    }

    const role = deriveRoleFromEmail(normalizedEmail, input.previewRole);
    const roleMeta = ROLE_METADATA[role];

    const user: AdminUser = {
      id: `mock-usr-${role}`,
      email: normalizedEmail,
      fullName: buildDisplayName(normalizedEmail, role),
      role,
      brandScopes: roleMeta.defaultBrandScopes,
      outletScopes: roleMeta.defaultOutletScopes,
      permissions: ROLE_PERMISSIONS[role],
    };

    const now = Date.now();
    const ttlMs = input.rememberSession
      ? 7 * 24 * 60 * 60 * 1000
      : 8 * 60 * 60 * 1000;

    const session: AuthSession = {
      user,
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + ttlMs).toISOString(),
      rememberSession: input.rememberSession,
      isMockPreview: true,
    };

    writeSessionMetadata(session);
    return session;
  }

  async logout(): Promise<void> {
    await delay(180);
    clearSessionMetadata();
  }

  getPersistedSession(): AuthSession | null {
    return readSessionMetadata();
  }

  async requestPasswordReset(
    input: ForgotPasswordRequest
  ): Promise<AuthServiceResult> {
    await delay(SIMULATED_DELAY_MS);
    const normalizedEmail = input.email.trim().toLowerCase();

    return {
      message: `Mock recovery flow complete for ${normalizedEmail}. No real email was dispatched because no backend is connected.`,
    };
  }

  async resetPassword(input: ResetPasswordRequest): Promise<AuthServiceResult> {
    await delay(SIMULATED_DELAY_MS);

    if (input.token.trim().toLowerCase() === 'expired') {
      throw new AuthServiceError(
        'INVALID_RESET_TOKEN',
        'This preview reset link is marked expired. Request a new reset link.'
      );
    }

    return {
      message:
        'Password reset simulated successfully in the mock UI adapter. Sign in with any 8+ character test value.',
    };
  }
}
