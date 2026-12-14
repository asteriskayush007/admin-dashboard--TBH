import { create } from 'zustand';
import { ROLE_METADATA, ROLE_PERMISSIONS } from '@/lib/permissions';
import { authService, AuthServiceError } from '@/services/auth';
import { SupabaseAuthAdapter } from '@/services/auth/supabaseAuthAdapter';
import type {
  AdminRole,
  AuthSession,
  AuthSessionStatus,
  LoginRequest,
} from '@/types/auth';

interface AuthState {
  status: AuthSessionStatus;
  session: AuthSession | null;
  isLoading: boolean;
  error: string | null;
  login: (input: LoginRequest) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshServerPermissions: () => Promise<void>;
  expireSession: () => void;
  clearError: () => void;
  /** UI-ONLY mock helper to preview role-scoped navigation & routes locally. */
  setPreviewRole: (role: AdminRole) => void;
}

function getInitialAuthSnapshot(): {
  status: AuthSessionStatus;
  session: AuthSession | null;
} {
  if (typeof window === 'undefined') {
    return { status: 'unauthenticated', session: null };
  }

  const persisted = authService.getPersistedSession();
  if (!persisted) {
    return { status: 'unauthenticated', session: null };
  }

  const isExpired = new Date(persisted.expiresAt).getTime() <= Date.now();
  if (isExpired) {
    return { status: 'expired', session: null };
  }

  return { status: 'authenticated', session: persisted };
}

const initialSnapshot = getInitialAuthSnapshot();

export const useAuthStore = create<AuthState>((set, get) => ({
  status: initialSnapshot.status,
  session: initialSnapshot.session,
  isLoading: false,
  error: null,

  login: async (input) => {
    set({ isLoading: true, error: null, status: 'authenticating' });
    try {
      const session = await authService.login(input);
      set({
        session,
        status: 'authenticated',
        isLoading: false,
        error: null,
      });
      return true;
    } catch (err) {
      const message =
        err instanceof AuthServiceError
          ? err.message
          : 'Unable to sign in to Admin Dashboard.';
      set({
        session: null,
        status: 'unauthenticated',
        isLoading: false,
        error: message,
      });
      return false;
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await authService.logout();
    } finally {
      set({
        session: null,
        status: 'unauthenticated',
        isLoading: false,
        error: null,
      });
    }
  },

  refreshServerPermissions: async () => {
    if (authService instanceof SupabaseAuthAdapter) {
      try {
        const refreshed = await authService.refreshServerSession();
        if (refreshed) {
          set({ session: refreshed, status: 'authenticated' });
        }
      } catch (err) {
        if (err instanceof AuthServiceError && err.code === 'UNAUTHORIZED') {
          await authService.logout();
          set({ session: null, status: 'unauthenticated', error: err.message });
        }
      }
    }
  },

  expireSession: () => {
    void authService.logout();
    set({
      session: null,
      status: 'expired',
      isLoading: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),

  setPreviewRole: (role) => {
    if (!authService.isMock) return;
    const current = get().session;
    if (!current) return;

    const meta = ROLE_METADATA[role];
    const updatedSession: AuthSession = {
      ...current,
      user: {
        ...current.user,
        role,
        brandScopes: meta.defaultBrandScopes,
        outletScopes: meta.defaultOutletScopes,
        permissions: ROLE_PERMISSIONS[role],
      },
    };
    set({ session: updatedSession });
  },
}));
