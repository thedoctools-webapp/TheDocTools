import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";
import { readAllRows } from "../_shared/read-all.ts";

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const denied = await requirePlatformAdminOrCronRequest(req)
  if (denied) return denied

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  try {
    const day = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const from = `${day}T00:00:00Z`
    const to = `${day}T23:59:59Z`

    // Every event of the day is read in pages; a failed read stops the rollup.
    const events = await readAllRows<{ event_name: string; user_id: string | null; session_id: string | null }>(
      'analytics_events',
      (lo, hi) => sb
        .from('analytics_events')
        .select('event_name,user_id,session_id')
        .gte('ts', from).lte('ts', to)
        .order('ts', { ascending: true }).order('id', { ascending: true })
        .range(lo, hi),
    )

    const groups = new Map<string, { count: number; users: Set<string>; sessions: Set<string> }>()
    for (const e of events ?? []) {
      const g = groups.get(e.event_name) ?? { count: 0, users: new Set(), sessions: new Set() }
      g.count++
      if (e.user_id) g.users.add(e.user_id)
      if (e.session_id) g.sessions.add(e.session_id)
      groups.set(e.event_name, g)
    }




    const rows = [...groups.entries()].map(([event_name, g]) => ({
      day, event_name, count: g.count,
      unique_users: g.users.size, unique_sessions: g.sessions.size,
    }))

    if (rows.length) {
      const { error: upErr } = await sb.from('analytics_daily').upsert(rows, { onConflict: 'day,event_name' })
      if (upErr) throw upErr
    }

    // Retention cohort — weekly, offset 0..7
    const cohortWeek = new Date()
    cohortWeek.setUTCDate(cohortWeek.getUTCDate() - cohortWeek.getUTCDay())
    // Simple stub: real cohort math can iterate weeks; keep row for observability
    await sb.from('analytics_cohorts').upsert({
      cohort_week: cohortWeek.toISOString().slice(0, 10),
      week_offset: 0,
      users: rows.reduce((s, r) => s + r.unique_users, 0),
      retained: 0,
    }, { onConflict: 'cohort_week,week_offset' })

    return new Response(JSON.stringify({ ok: true, day, groups: rows.length }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
