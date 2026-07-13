// Wave E | Webhook digest pump.
// Called by pg_cron on a short schedule (e.g. every 5 minutes). For every
// webhook whose oldest pending event exceeds its digest window, rolls all
// pending events into one webhook_deliveries row.
// Auth: service-role bearer only (matches outbox-pump / delivery-pump).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const pumpSecret = Deno.env.get('PUMP_INVOKE_SECRET') ?? '';
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token || (token !== serviceKey && (!pumpSecret || token !== pumpSecret))) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);
    const { data, error } = await admin.rpc('flush_webhook_digests');
    if (error) {
      console.error('digest_pump_error', error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const row = Array.isArray(data) ? data[0] : data;
    return new Response(
      JSON.stringify({ ok: true, flushed: row?.flushed ?? 0, events_bundled: row?.events_bundled ?? 0 }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (e) {
    console.error('digest_pump_unhandled', e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
