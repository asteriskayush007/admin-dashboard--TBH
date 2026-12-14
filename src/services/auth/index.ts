import { isCentralApiConfigured } from '@/lib/apiClient';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { MockAuthAdapter } from '@/services/auth/mockAuthAdapter';
import { SupabaseAuthAdapter } from '@/services/auth/supabaseAuthAdapter';
import type { AuthService } from '@/types/auth';

/**
 * Active auth service singleton.
 * Automatically activates SupabaseAuthAdapter when Central Express API or Supabase
 * is configured; falls back cleanly to MockAuthAdapter for isolated UI preview.
 */
export const authService: AuthService =
  isSupabaseConfigured() || isCentralApiConfigured()
    ? new SupabaseAuthAdapter()
    : new MockAuthAdapter();

export { AuthServiceError } from '@/services/auth/authService';
export type { AuthService } from '@/types/auth';
