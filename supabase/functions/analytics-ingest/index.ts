import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { normalizeLegacyAnalyticsEvent } from '../_shared/legacy-analytics.ts'

function requiredEnv(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`${name} is not configured`)
  return value
}

import { readJsonCapped } from '../_shared/body-limit.ts'
import { enforceVisitorLimit } from '../_shared/rate-limit.ts'
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405, headers: corsHeaders })
  try {
    const read = await readJsonCapped(req, 262_144)
    const limited = await enforceVisitorLimit(req, 'analytics-ingest', corsHeaders)
    if (limited) return limited
    if (!read.ok) {
      return new Response(JSON.stringify({ error: read.reason === 'too_large' ? 'payload too large' : 'invalid json' }), {
        status: read.reason === 'too_large' ? 413 : 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const body: unknown = read.value
    const events = Array.isArray((body as { events?: unknown })?.events)
      ? (body as { events: unknown[] }).events.slice(0, 100)
      : [body]
    const sb = createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'))

    let userId: string | null = null
    const auth = req.headers.get('Authorization')
    if (auth?.startsWith('Bearer ')) {
      const anon = createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_ANON_KEY'), {
        global: { headers: { Authorization: auth } },
      })
      const { data, error } = await anon.auth.getUser(auth.slice(7))
      if (!error) userId = data.user?.id ?? null
    }

    const rows = events
      .map((event) => normalizeLegacyAnalyticsEvent(event, userId))
      .filter((row) => row !== null)
    if (rows.length === 0) {
      return new Response(JSON.stringify({ ok: true, inserted: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { error } = await sb.from('analytics_events').insert(rows)
    if (error) {
      console.error('analytics_ingest_failed', error.message)
      return new Response(JSON.stringify({ error: 'ingest failed' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    return new Response(JSON.stringify({ ok: true, inserted: rows.length }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    console.error('analytics_ingest_bad_request', e instanceof Error ? e.message : 'unknown error')
    return new Response(JSON.stringify({ error: 'bad request' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
