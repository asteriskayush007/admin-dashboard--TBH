import { getSupabaseConfig, isSupabaseConfigured } from '@/lib/supabaseClient';
import {
  buildProductImagePath,
  STORAGE_BUCKETS,
  validateMediaUpload,
} from '@/lib/supabaseStorage';
import { getStoredSupabaseAccessToken } from '@/services/auth/supabaseAuthAdapter';
import type { BrandId } from '@/types/brand';

const CENTRAL_PROD_BACKEND_URL = 'https://biryani-heritage-takeaway-website.onrender.com';
const configuredCentralUrl = (
  (import.meta.env.VITE_CENTRAL_API_URL as string | undefined) ||
  (import.meta.env.VITE_BACKEND_URL as string | undefined) ||
  ''
)
  .trim()
  .replace(/\/+$/, '');

const CENTRAL_API_URL =
  configuredCentralUrl || (import.meta.env.PROD ? CENTRAL_PROD_BACKEND_URL : '');

export function isCentralApiConfigured(): boolean {
  return Boolean(CENTRAL_API_URL);
}

export function getCentralApiUrl(): string {
  return CENTRAL_API_URL;
}

export class CentralApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'CentralApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface CentralEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export async function centralApiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    accessToken?: string | null;
    headers?: Record<string, string>;
  } = {}
): Promise<T> {
  if (!CENTRAL_API_URL) {
    throw new CentralApiError(503, 'CENTRAL_API_UNCONFIGURED', 'VITE_CENTRAL_API_URL is not configured.');
  }

  const token = options.accessToken ?? getStoredSupabaseAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let res: Response;
  try {
    res = await fetch(`${CENTRAL_API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (err) {
    throw new CentralApiError(
      0,
      'NETWORK_ERROR',
      err instanceof Error ? err.message : 'Unable to reach Central Backend API.'
    );
  }

  let parsed: CentralEnvelope<T> | null = null;
  try {
    parsed = (await res.json()) as CentralEnvelope<T>;
  } catch {
    parsed = null;
  }

  if (!res.ok || !parsed?.success) {
    throw new CentralApiError(
      res.status,
      parsed?.error?.code || `HTTP_${res.status}`,
      parsed?.error?.message || `Backend request failed (${res.status}).`,
      parsed?.error?.details
    );
  }

  return parsed.data as T;
}

export const apiClient = {
  get: <T>(path: string, accessToken?: string | null) =>
    centralApiRequest<T>(path, { method: 'GET', accessToken }),
  post: <T>(path: string, body?: unknown, accessToken?: string | null) =>
    centralApiRequest<T>(path, { method: 'POST', body, accessToken }),
  patch: <T>(path: string, body?: unknown, accessToken?: string | null) =>
    centralApiRequest<T>(path, { method: 'PATCH', body, accessToken }),
  delete: <T>(path: string, accessToken?: string | null) =>
    centralApiRequest<T>(path, { method: 'DELETE', accessToken }),
};

/**
 * Uploads a validated image file to Supabase Storage `product-images` bucket
 * using the authenticated operator JWT + public Anon Key (never service role).
 */
export async function uploadProductImageToStorage(
  brandSlug: BrandId,
  productKey: string,
  file: File
): Promise<string> {
  const check = validateMediaUpload(file, 'product');
  if (!check.valid) {
    throw new CentralApiError(400, 'INVALID_MEDIA', check.error);
  }
  if (!isSupabaseConfigured()) {
    throw new CentralApiError(503, 'SUPABASE_UNCONFIGURED', 'Supabase storage is not configured.');
  }

  const { url, anonKey } = getSupabaseConfig();
  const token = getStoredSupabaseAccessToken();
  const objectPath = buildProductImagePath(brandSlug, productKey, file.name);

  const res = await fetch(
    `${url}/storage/v1/object/${STORAGE_BUCKETS.PRODUCT_IMAGES}/${objectPath}`,
    {
      method: 'POST',
      headers: {
        apikey: anonKey,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'Content-Type': file.type,
        'x-upsert': 'true',
      },
      body: file,
    }
  );

  if (!res.ok) {
    let msg = `Image upload failed (${res.status})`;
    try {
      const errJson = (await res.json()) as { message?: string; error?: string };
      msg = errJson.message || errJson.error || msg;
    } catch {
      // ignore non-json storage error
    }
    throw new CentralApiError(res.status, 'STORAGE_UPLOAD_FAILED', msg);
  }

  return `${url}/storage/v1/object/public/${STORAGE_BUCKETS.PRODUCT_IMAGES}/${objectPath}`;
}
