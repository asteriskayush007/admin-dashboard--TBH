// Supabase Edge Function: Verified Payment Webhook Handler
// Reads per-brand webhook secrets exclusively on server via service_role / env Vault.

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

async function verifyHmacSha256Hex(secret: string, payload: string, signature: string): Promise<boolean> {
  const keyData = new TextEncoder().encode(secret);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signed = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(payload));
  const computedHex = Array.from(new Uint8Array(signed))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return computedHex.length === signature.length && computedHex === signature.toLowerCase();
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const signature = req.headers.get('x-gateway-signature') ?? '';
  const brandSlug = req.headers.get('x-brand-slug') ?? '';
  const rawBody = await req.text();

  if (!signature || !brandSlug) {
    return jsonResponse({ error: 'Missing webhook signature or brand header' }, 400);
  }

  // Per-brand server secret lookup (never stored in client-readable DB columns)
  const envKey = `PAYMENT_WEBHOOK_SECRET_${brandSlug.toUpperCase().replace(/-/g, '_')}`;
  const webhookSecret = Deno.env.get(envKey);
  if (!webhookSecret) {
    return jsonResponse({ error: 'Gateway webhook secret not configured for brand' }, 500);
  }

  const isValid = await verifyHmacSha256Hex(webhookSecret, rawBody, signature);
  if (!isValid) {
    return jsonResponse({ error: 'Invalid webhook signature' }, 401);
  }

  let event: { eventId?: string; orderId?: string; status?: string };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'Invalid JSON webhook body' }, 400);
  }

  return jsonResponse({
    accepted: true,
    brandSlug,
    eventId: event.eventId ?? null,
    orderId: event.orderId ?? null,
    verified: true,
  });
});
