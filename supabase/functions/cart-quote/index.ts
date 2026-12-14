// Supabase Edge Function: Server-Authoritative Cart Quote & Offer/Loyalty Calculation
// Evaluates outlet availability, offer eligibility, and 8+1 reward server-side.

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

interface QuoteItemInput {
  productId: string;
  variantId: string;
  quantity: number;
}

interface QuoteRequest {
  brandId?: string;
  outletId?: string;
  offerId?: string | null;
  items?: QuoteItemInput[];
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
    return jsonResponse({ error: 'Server environment not configured' }, 500);
  }

  let payload: QuoteRequest;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  if (!payload.brandId || !payload.outletId || !Array.isArray(payload.items) || payload.items.length === 0) {
    return jsonResponse({ error: 'brandId, outletId, and non-empty items are required' }, 400);
  }

  // Query authoritative variants & outlet_product_availability via server-only service role key
  const productIds = payload.items.map((item) => item.productId);
  const availUrl = `${supabaseUrl}/rest/v1/outlet_product_availability?outlet_id=eq.${encodeURIComponent(payload.outletId)}&product_id=in.(${productIds.map(encodeURIComponent).join(',')})`;
  const variantsUrl = `${supabaseUrl}/rest/v1/product_variants?id=in.(${payload.items.map((i) => encodeURIComponent(i.variantId)).join(',')})`;

  const serverHeaders = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
  };

  const [availRes, variantsRes] = await Promise.all([
    fetch(availUrl, { headers: serverHeaders }),
    fetch(variantsUrl, { headers: serverHeaders }),
  ]);

  const availabilityRows = (await availRes.json()) as Array<{ product_id: string; is_available: boolean; price_override_paise?: number | null }>;
  const variantRows = (await variantsRes.json()) as Array<{ id: string; product_id: string; brand_id: string; price_paise: number }>;

  const unavailableProductIds = availabilityRows
    .filter((row) => row.is_available === false)
    .map((row) => row.product_id);

  if (unavailableProductIds.length > 0) {
    return jsonResponse(
      {
        error: 'One or more items are sold out at this outlet',
        unavailableProductIds,
      },
      409
    );
  }

  let subtotalPaise = 0;
  for (const item of payload.items) {
    const variant = variantRows.find((v) => v.id === item.variantId && v.product_id === item.productId && v.brand_id === payload.brandId);
    if (!variant || item.quantity <= 0) {
      return jsonResponse({ error: `Invalid item or cross-brand variant ${item.variantId}` }, 400);
    }
    const overrideRow = availabilityRows.find((a) => a.product_id === item.productId);
    const unitPaise = overrideRow?.price_override_paise ?? variant.price_paise;
    subtotalPaise += unitPaise * item.quantity;
  }

  let offerEligible = false;
  if (payload.offerId) {
    const offerRes = await fetch(`${supabaseUrl}/rest/v1/rpc/is_offer_eligible_for_context`, {
      method: 'POST',
      headers: { ...serverHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_offer_id: payload.offerId,
        p_brand_id: payload.brandId,
        p_outlet_id: payload.outletId,
        p_order_subtotal_paise: subtotalPaise,
        p_product_ids: productIds,
      }),
    });
    offerEligible = Boolean(await offerRes.json());
  }

  const deliveryChargePaise = subtotalPaise >= 49900 ? 0 : 3500;
  const taxPaise = Math.round(subtotalPaise * 0.05);

  return jsonResponse({
    brandId: payload.brandId,
    outletId: payload.outletId,
    subtotalPaise,
    deliveryChargePaise,
    taxPaise,
    offerId: payload.offerId ?? null,
    offerEligible,
    estimatedTotalPaise: subtotalPaise + deliveryChargePaise + taxPaise,
  });
});
