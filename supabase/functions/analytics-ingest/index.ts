import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const body = await req.json()
    const events = Array.isArray(body?.events) ? body.events : [body]
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // Optional user attribution
    let userId: string | null = null
    const auth = req.headers.get('Authorization')
    if (auth?.startsWith('Bearer ')) {
      const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: auth } },
      })
      const { data } = await anon.auth.getClaims(auth.replace('Bearer ', ''))
      userId = data?.claims?.sub ?? null
    }

    const rows = events.slice(0, 100).map((e: any) => ({
      user_id: userId,
      session_id: String(e.session_id ?? '').slice(0, 128) || null,
      tenant_id: e.tenant_id ?? null,
      event_name: String(e.event_name ?? 'unknown').slice(0, 128),
      path: e.path ? String(e.path).slice(0, 512) : null,
      referrer: e.referrer ? String(e.referrer).slice(0, 512) : null,
      properties: e.properties ?? {},
      device: e.device ? String(e.device).slice(0, 32) : null,
      country: e.country ? String(e.country).slice(0, 8) : null,
      utm: e.utm ?? {},
      ts: e.ts ?? new Date().toISOString(),
    }))

    const { error } = await sb.from('analytics_events').insert(rows)
    if (error) throw error
    return new Response(JSON.stringify({ ok: true, inserted: rows.length }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
