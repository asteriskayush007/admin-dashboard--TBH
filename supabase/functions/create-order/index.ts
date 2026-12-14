// Supabase Edge Function: Server-Authoritative Order Creation
// Validates outlet availability, pricing, Global Offer limits, 8+1 loyalty, and idempotency server-side.

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

interface CreateOrderPayload {
  brandId?: string;
  outletId?: string;
  customerId?: string;
  addressSnapshot?: Record<string, unknown>;
  paymentMethod?: 'cod' | 'upi_online' | 'card' | 'wallet';
  items?: Array<{
    product_id: string;
    variant_id: string;
    quantity: number;
    instructions?: string;
  }>;
  idempotencyKey?: string;
  offerId?: string | null;
  deliveryInstruction?: string | null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Authentication required for order creation' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Server environment missing' }, 500);
  }

  let body: CreateOrderPayload;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  if (
    !body.brandId ||
    !body.outletId ||
    !body.customerId ||
    !body.addressSnapshot ||
    !body.paymentMethod ||
    !body.idempotencyKey ||
    !Array.isArray(body.items) ||
    body.items.length === 0
  ) {
    return jsonResponse({ error: 'Missing required order fields' }, 400);
  }

  const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/create_verified_order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseAnonKey,
      Authorization: authHeader,
    },
    body: JSON.stringify({
      p_brand_id: body.brandId,
      p_outlet_id: body.outletId,
      p_customer_id: body.customerId,
      p_address_snapshot: body.addressSnapshot,
      p_payment_method: body.paymentMethod,
      p_items: body.items,
      p_idempotency_key: body.idempotencyKey,
      p_offer_id: body.offerId ?? null,
      p_delivery_instruction: body.deliveryInstruction ?? null,
    }),
  });

  const data = await rpcRes.json();
  return jsonResponse(data, rpcRes.status);
});
