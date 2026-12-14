// Supabase Edge Function: Server-side Order Status Transition Endpoint
// Enforces JWT authentication + calls Postgres transition_order_status RPC (RBAC + state machine).

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

interface TransitionPayload {
  orderId?: string;
  nextStatus?: string;
  note?: string;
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
    return jsonResponse({ error: 'Missing bearer token' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Server configuration missing' }, 500);
  }

  let body: TransitionPayload;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  if (!body.orderId || !body.nextStatus) {
    return jsonResponse({ error: 'orderId and nextStatus are required' }, 400);
  }

  // Forward user JWT so Postgres RLS + SECURITY DEFINER checks evaluate real caller permissions
  const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/transition_order_status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseAnonKey,
      Authorization: authHeader,
    },
    body: JSON.stringify({
      p_order_id: body.orderId,
      p_next_status: body.nextStatus,
      p_note: body.note ?? null,
    }),
  });

  const data = await rpcRes.json();
  return jsonResponse(data, rpcRes.status);
});
