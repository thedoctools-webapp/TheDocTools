// Enterprise Event Tracking Platform | Event Gateway
// Pipeline: auth -> validation (registry + JSON schema) -> PII redaction ->
// enrichment -> deduplication -> storage -> sessionization -> goal/conversion eval.
// Rejected events are routed to the dead-letter table, never silently dropped.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { canUseTrackingSession, isUnsafeObjectKey, trustedScopeId } from '../_shared/security-boundaries.ts'
import { loadTrustedScopes } from '../_shared/trusted-scopes.ts'
import { deviceFromUa } from './ua-class.ts'
import { readJsonCapped } from '../_shared/body-limit.ts'
import { enforceVisitorLimit } from '../_shared/rate-limit.ts'
import { safeTrackingProperties } from '../_shared/tracking-privacy.ts'
import { recordedAddress } from "../_shared/rate-limit-policy.ts";

type Json = Record<string, unknown>

interface InboundEvent {
  event_id?: string
  name?: string
  event_type?: string
  schema_version?: number
  tenant_id?: string | null
  org_id?: string | null
  anonymous_id?: string | null
  session_id?: string | null
  request_id?: string | null
  trace_id?: string | null
  source?: string
  platform?: string
  sdk_version?: string
  properties?: Json
  context?: Json
  sequence_number?: number
  occurred_at?: string
}

const SENSITIVE_KEYS = [
  'password', 'passwd', 'secret', 'token', 'api_key', 'apikey', 'authorization',
  'credit_card', 'card_number', 'cvv', 'ssn', 'file_content', 'content',
  'access_token', 'refresh_token', 'private_key',
]

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[depth]'
  if (typeof value === 'string') {
    return value.length > 2048 ? value.slice(0, 2048) : value.replace(EMAIL_RE, '[redacted-email]')
  }
  if (Array.isArray(value)) return value.slice(0, 100).map((v) => redact(v, depth + 1))
  if (value && typeof value === 'object') {
    const out: Json = {}
    for (const [k, v] of Object.entries(value as Json)) {
      if (isUnsafeObjectKey(k)) continue
      if (SENSITIVE_KEYS.some((s) => k.toLowerCase().includes(s))) { out[k] = '[redacted]'; continue }
      out[k] = redact(v, depth + 1)
    }
    return out
  }
  return value
}

/** Minimal JSON Schema subset validator: type, required, properties, enum. */
function validateSchema(schema: Json, data: Json, path = ''): string[] {
  const errors: string[] = []
  const required = Array.isArray(schema.required) ? schema.required as string[] : []
  for (const key of required) {
    if (data[key] === undefined || data[key] === null) errors.push(`${path}${key} is required`)
  }
  const props = (schema.properties ?? {}) as Record<string, Json>
  for (const [key, spec] of Object.entries(props)) {
    const val = data[key]
    if (val === undefined || val === null) continue
    const t = spec.type as string | undefined
    if (t === 'string' && typeof val !== 'string') errors.push(`${path}${key} must be a string`)
    if (t === 'number' && typeof val !== 'number') errors.push(`${path}${key} must be a number`)
    if (t === 'integer' && !Number.isInteger(val)) errors.push(`${path}${key} must be an integer`)
    if (t === 'boolean' && typeof val !== 'boolean') errors.push(`${path}${key} must be a boolean`)
    if (t === 'array' && !Array.isArray(val)) errors.push(`${path}${key} must be an array`)
    if (t === 'object' && (typeof val !== 'object' || Array.isArray(val))) errors.push(`${path}${key} must be an object`)
    if (Array.isArray(spec.enum) && !(spec.enum as unknown[]).includes(val)) {
      errors.push(`${path}${key} must be one of ${(spec.enum as unknown[]).join(', ')}`)
    }
    if (t === 'object' && val && typeof val === 'object') {
      errors.push(...validateSchema(spec, val as Json, `${path}${key}.`))
    }
  }
  return errors
}

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  try {
    const url = new URL(req.url)
    // A batch from the app is at most 20 small events; anything over the limit is not read.
    const read = await readJsonCapped(req, 524_288)
    const limited = await enforceVisitorLimit(req, 'track-ingest', corsHeaders)
    if (limited) return limited
    if (!read.ok && read.reason === 'too_large') return json({ error: 'payload_too_large', max_bytes: 524_288 }, 413)
    // deno-lint-ignore no-explicit-any
    const raw = read.ok ? (read.value as any) : null
    if (!raw) return json({ error: 'invalid_json' }, 400)

    const inbound: InboundEvent[] = Array.isArray(raw?.events) ? raw.events : [raw]
    if (inbound.length === 0) return json({ ok: true, accepted: 0, rejected: 0 })
    if (inbound.length > 200) return json({ error: 'batch_too_large', max: 200 }, 413)

    const service = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    const submittedSessionIds = [...new Set(inbound
      .map((event) => typeof event.session_id === 'string' ? event.session_id.slice(0, 128) : '')
      .filter(Boolean))]
    const sessionOwners = new Map<string, { user_id: string | null; anonymous_id: string | null }>()
    if (submittedSessionIds.length > 0) {
      const { data: knownSessions, error: sessionLookupError } = await service
        .from('track_sessions')
        .select('session_id, user_id, anonymous_id')
        .in('session_id', submittedSessionIds)
      if (sessionLookupError) return json({ error: 'session_validation_unavailable' }, 503)
      for (const session of knownSessions ?? []) {
        sessionOwners.set(session.session_id, { user_id: session.user_id, anonymous_id: session.anonymous_id })
      }
    }

    // ---- Identity: attribute to a signed-in user when a valid bearer token is present
    let userId: string | null = null
    const authHeader = req.headers.get('Authorization')
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '')
      const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: authHeader } },
      })
      const { data } = await anon.auth.getClaims(token)
      const sub = data?.claims?.sub
      if (typeof sub === 'string' && UUID_RE.test(sub)) userId = sub
    }

    // An organisation or tenant label is kept only when the verified caller
    // belongs to it. A signed-out visitor's events carry neither.
    const trustedScopes = await loadTrustedScopes(service, userId)

    // ---- Registry lookup (active + deprecated definitions accept traffic)
    const names = [...new Set(inbound.map((e) => String(e.name ?? '')).filter(Boolean))]
    const { data: defs } = await service
      .from('track_event_defs')
      .select('name, version, event_type, json_schema, required_properties, status, data_classification')
      .in('name', names)
    const defByName = new Map<string, any>()
    for (const d of defs ?? []) {
      const prev = defByName.get(d.name)
      if (!prev || d.version > prev.version) defByName.set(d.name, d)
    }

    const ua = req.headers.get('user-agent') ?? ''
    const { device, browser, os } = deviceFromUa(ua)
    const country = req.headers.get('cf-ipgeo-country') ?? req.headers.get('x-country') ?? null
    const ipSalt = new Date().toISOString().slice(0, 10)
    const ipRaw = recordedAddress(req.headers) ?? ''
    const ipHash = ipRaw ? await sha256(`${ipSalt}:${ipRaw}`) : null
    const receivedAt = new Date().toISOString()
    const dnt = req.headers.get('dnt') === '1' || url.searchParams.get('dnt') === '1'
    if (dnt) return json({ ok: true, accepted: 0, rejected: 0, reason: 'dnt' })

    const rows: Json[] = []
    const dlq: Json[] = []
    // Events sent for someone else's session are dropped without a trace in the
    // answer, so a sender cannot learn which session identifiers exist.
    let droppedForSession = 0

    for (const e of inbound) {
      const name = String(e.name ?? '').trim()
      const errors: string[] = []
      if (!name) errors.push('name is required')
      const def = defByName.get(name)
      if (name && !def) errors.push(`event "${name}" is not in the event registry`)
      if (def?.status === 'archived') errors.push(`event "${name}" is archived`)

      const properties = (e.properties && typeof e.properties === 'object' && !Array.isArray(e.properties))
        ? e.properties as Json : {}
      const sessionId = typeof e.session_id === 'string' ? e.session_id.slice(0, 128) : null
      const anonymousId = e.anonymous_id ? String(e.anonymous_id).slice(0, 128) : null
      const knownSession = sessionId ? sessionOwners.get(sessionId) : undefined
      if (knownSession && !canUseTrackingSession(knownSession, { userId, anonymousId })) {
        droppedForSession += 1
        continue
      }
      if (def?.json_schema) errors.push(...validateSchema(def.json_schema as Json, properties))
      for (const key of (def?.required_properties ?? [])) {
        if (properties[key] === undefined || properties[key] === null) errors.push(`property "${key}" is required`)
      }
      if (e.tenant_id && !UUID_RE.test(String(e.tenant_id))) errors.push('tenant_id must be a uuid')
      if (e.org_id && !UUID_RE.test(String(e.org_id))) errors.push('org_id must be a uuid')
      if (e.schema_version && def && Number(e.schema_version) > Number(def.version)) {
        errors.push(`schema_version ${e.schema_version} is ahead of registry version ${def.version}`)
      }

      if (errors.length > 0) {
        dlq.push({
          event_name: name || null,
          reason: 'validation_failed',
          errors,
          payload: { event_name: name, properties: safeTrackingProperties(name, properties, String(properties.path ?? "/unknown")) },
          tenant_id: trustedScopeId(e.tenant_id, trustedScopes),
        })
        continue
      }

      const eventId = e.event_id && String(e.event_id).length <= 128 ? String(e.event_id) : crypto.randomUUID()
      const idemKey = req.headers.get('x-idempotency-key') ?? ''
      rows.push({
        event_id: eventId,
        name,
        event_type: def.event_type,
        schema_version: def.version,
        tenant_id: trustedScopeId(e.tenant_id, trustedScopes),
        org_id: trustedScopeId(e.org_id, trustedScopes),
        user_id: userId,
        anonymous_id: anonymousId,
        session_id: sessionId,
        request_id: e.request_id ? String(e.request_id).slice(0, 128) : null,
        trace_id: e.trace_id ? String(e.trace_id).slice(0, 128) : null,
        source: e.source ? String(e.source).slice(0, 32) : 'web',
        platform: e.platform ? String(e.platform).slice(0, 32) : 'browser',
        sdk_version: e.sdk_version ? String(e.sdk_version).slice(0, 32) : null,
        properties: safeTrackingProperties(name, properties, String(properties.path ?? "/unknown")),
        context: {
          device, browser, os, country,
          ip_hash: ipHash,
          user_agent_class: device,
        },
        metadata: { ingested_by: 'track-ingest', idempotency_key: idemKey || null },
        sequence_number: Number.isFinite(e.sequence_number) ? e.sequence_number : null,
        occurred_at: e.occurred_at ?? receivedAt,
        received_at: receivedAt,
        dedup_key: await sha256(`${name}:${eventId}:${idemKey}`),
      })
    }

    let inserted: any[] = []
    if (rows.length > 0) {
      // Retry-safe: duplicate dedup_keys are ignored, never double counted.
      const { data, error } = await service
        .from('track_events')
        .upsert(rows, { onConflict: 'dedup_key', ignoreDuplicates: true })
        .select('id, name, session_id, user_id, anonymous_id, tenant_id, org_id, properties, context, occurred_at')
      if (error) {
        dlq.push({ reason: 'storage_failed', errors: [error.message], payload: { count: rows.length } })
      } else {
        inserted = data ?? []
      }
    }

    if (dlq.length > 0) await service.from('track_event_dlq').insert(dlq)

    // ---- Sessionization + identity resolution
    for (const row of inserted) {
      if (!row.session_id) continue
      const campaign = (row.properties?.utm ?? row.context?.utm ?? {}) as Json
      const path = (row.properties?.path ?? null) as string | null
      const { data: existing, error: existingError } = await service
        .from('track_sessions').select('id, event_count, user_id, anonymous_id').eq('session_id', row.session_id).maybeSingle()
      if (existingError) continue
      if (existing) {
        if (!canUseTrackingSession(existing, { userId: row.user_id, anonymousId: row.anonymous_id })) continue
        let sessionUpdate = service.from('track_sessions').update({
          last_event_at: row.occurred_at,
          exit_path: path ?? undefined,
          event_count: (existing.event_count ?? 0) + 1,
        }).eq('id', existing.id)
        sessionUpdate = existing.user_id
          ? sessionUpdate.eq('user_id', existing.user_id)
          : sessionUpdate.is('user_id', null)
        await sessionUpdate
      } else {
        await service.from('track_sessions').insert({
          session_id: row.session_id,
          tenant_id: row.tenant_id, org_id: row.org_id,
          user_id: row.user_id, anonymous_id: row.anonymous_id,
          started_at: row.occurred_at, last_event_at: row.occurred_at,
          entry_path: path, exit_path: path,
          device: row.context?.device, browser: row.context?.browser, os: row.context?.os,
          country: row.context?.country, referrer: (row.properties?.referrer ?? null) as string | null,
          campaign, event_count: 1,
        })
      }
      if (row.user_id && row.anonymous_id) {
        // A visitor identifier already tied to another account is not handed to
        // this one: the identifier is typed by the sender and proves nothing.
        const { data: owners, error: ownersError } = await service
          .from('track_identities').select('user_id')
          .eq('anonymous_id', row.anonymous_id).neq('user_id', row.user_id).limit(1)
        if (ownersError || (owners ?? []).length > 0) continue
        await service.from('track_identities').upsert({
          anonymous_id: row.anonymous_id,
          user_id: row.user_id,
          tenant_id: row.tenant_id,
          org_id: row.org_id,
          method: row.name === 'user.identified' ? 'identify' : 'implicit',
        }, { onConflict: 'anonymous_id,user_id', ignoreDuplicates: true })
      }
    }

    // ---- Goal evaluation + conversion detection
    if (inserted.length > 0) {
      const insertedNames = [...new Set(inserted.map((r) => r.name))]
      const { data: goals } = await service
        .from('track_goals')
        .select('id, key, trigger_event, conditions, value_property, currency, goal_type')
        .eq('status', 'active')
        .in('trigger_event', insertedNames)

      const conversions: Json[] = []
      for (const goal of goals ?? []) {
        for (const row of inserted.filter((r) => r.name === goal.trigger_event)) {
          const cond = (goal.conditions ?? {}) as Json
          const matches = Object.entries(cond).every(([k, v]) => row.properties?.[k] === v)
          if (!matches) continue
          const valRaw = goal.value_property ? row.properties?.[goal.value_property] : null
          conversions.push({
            goal_id: goal.id,
            event_row_id: row.id,
            tenant_id: row.tenant_id, org_id: row.org_id,
            user_id: row.user_id, anonymous_id: row.anonymous_id,
            session_id: row.session_id,
            conversion_type: goal.goal_type === 'revenue' ? 'ecommerce' : 'goal',
            value_amount: typeof valRaw === 'number' ? valRaw : null,
            currency: goal.currency,
            first_touch: (row.properties?.first_touch ?? row.context?.first_touch ?? {}) as Json,
            last_touch: (row.properties?.utm ?? row.context?.utm ?? {}) as Json,
            experiment_key: (row.properties?.experiment_key ?? null) as string | null,
            variant: (row.properties?.variant ?? null) as string | null,
            converted_at: row.occurred_at,
            dedup_key: await sha256(`${goal.id}:${row.id}`),
          })
        }
      }
      if (conversions.length > 0) {
        await service.from('track_conversions')
          .upsert(conversions, { onConflict: 'dedup_key', ignoreDuplicates: true })
      }
    }

    return json({
      ok: true,
      accepted: inserted.length + droppedForSession,
      deduplicated: rows.length - inserted.length,
      rejected: dlq.length,
    })
  } catch (err) {
    return json({ error: (err as Error).message }, 400)
  }
})
