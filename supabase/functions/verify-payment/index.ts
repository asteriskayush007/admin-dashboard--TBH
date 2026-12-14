// Supabase Edge Function: Server-Side Payment Callback Verification
// Never trusts client "success" flags; verifies HMAC signature against brand secret on server.

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

interface VerifyPaymentPayload {
  orderId?: string;
  brandSlug?: string;
  provider?: 'razorpay' | 'cashfree' | 'payu' | 'stripe';
  providerOrderId?: string;
  providerPaymentId?: string;
  signature?: string;
  amountPaise?: number;
  outcome?: 'paid' | 'failed';
}

async function verifyGatewaySignature(secret: string, message: string, expectedHex: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  const computed = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return computed.length === expectedHex.length && computed === expectedHex.toLowerCase();
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Server environment missing' }, 500);
  }

  let body: VerifyPaymentPayload;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  if (
    !body.orderId ||
    !body.brandSlug ||
    !body.provider ||
    !body.providerOrderId ||
    !body.providerPaymentId ||
    !body.signature ||
    typeof body.amountPaise !== 'number'
  ) {
    return jsonResponse({ error: 'Incomplete payment verification payload' }, 400);
  }

  const envKey = `PAYMENT_WEBHOOK_SECRET_${body.brandSlug.toUpperCase().replace(/-/g, '_')}`;
  const secret = Deno.env.get(envKey);
  if (!secret) {
    return jsonResponse({ error: 'Gateway secret not configured for brand' }, 500);
  }

  const signedPayload = `${body.providerOrderId}|${body.providerPaymentId}`;
  const signatureOk = await verifyGatewaySignature(secret, signedPayload, body.signature);
  if (!signatureOk) {
    return jsonResponse({ error: 'Gateway signature mismatch' }, 401);
  }

  const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/finalize_verified_payment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify({
      p_order_id: body.orderId,
      p_provider: body.provider,
      p_provider_order_id: body.providerOrderId,
      p_provider_payment_id: body.providerPaymentId,
      p_webhook_event_id: `verify_${body.providerPaymentId}`,
      p_amount_paise: body.amountPaise,
      p_status: body.outcome === 'failed' ? 'failed' : 'paid',
      p_signature_verified: true,
    }),
  });

  const data = await rpcRes.json();
  return jsonResponse(data, rpcRes.status);
});
