/**
 * Lightweight, dependency-free Supabase REST / Auth / Edge Function client
 * for the isolated Admin Dashboard.
 *
 * SECURITY: Uses ONLY public VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
 * Service-role keys and payment secrets must NEVER appear in frontend code.
 */

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '') ?? '';
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabaseConfig() {
  return {
    url: SUPABASE_URL,
    anonKey: SUPABASE_ANON_KEY,
  };
}

export class SupabaseHttpError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'SupabaseHttpError';
    this.status = status;
    this.code = code;
  }
}

async function parseJsonSafe(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

export async function supabaseFetch<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    accessToken?: string | null;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): Promise<T> {
  if (!isSupabaseConfigured()) {
    throw new SupabaseHttpError(503, 'Supabase environment is not configured');
  }

  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    ...(options.accessToken ? { Authorization: `Bearer ${options.accessToken}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${SUPABASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const errObj = (data ?? {}) as { message?: string; error_description?: string; error?: string; code?: string };
    throw new SupabaseHttpError(
      res.status,
      errObj.error_description || errObj.message || errObj.error || `Request failed (${res.status})`,
      errObj.code
    );
  }

  return data as T;
}

export async function supabaseRest<T>(
  tableAndQuery: string,
  accessToken?: string | null,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; prefer?: string } = {}
): Promise<T> {
  return supabaseFetch<T>(`/rest/v1/${tableAndQuery}`, {
    method: options.method,
    accessToken,
    body: options.body,
    headers: options.prefer ? { Prefer: options.prefer } : undefined,
  });
}

export async function supabaseRpc<T>(
  fnName: string,
  params: Record<string, unknown>,
  accessToken?: string | null
): Promise<T> {
  return supabaseFetch<T>(`/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    accessToken,
    body: params,
  });
}

export async function supabaseFunction<T>(
  fnName: string,
  body: unknown,
  accessToken?: string | null
): Promise<T> {
  return supabaseFetch<T>(`/functions/v1/${fnName}`, {
    method: 'POST',
    accessToken,
    body,
  });
}
