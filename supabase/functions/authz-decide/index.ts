// Authorization Decision Engine (Wave 2, revised for real schema).
// POST /authz-decide { checks: [{ permission, resource?, context? }] }
// Returns { decisions: [{ allow, reason, permission, cached }] }

import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';

const CheckSchema = z.object({
  permission: z.string().min(1).max(200),
  resource: z.record(z.string(), z.unknown()).optional(),
  context: z.record(z.string(), z.unknown()).optional(),
});
const BodySchema = z.object({
  checks: z.array(CheckSchema).min(1).max(50),
  org_id: z.string().uuid().optional(),
});

async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'unauthenticated' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const sbUser = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const token = authHeader.replace('Bearer ', '');
  const { data: claims, error: claimsErr } = await sbUser.auth.getClaims(token);
  if (claimsErr || !claims?.claims?.sub) {
    return new Response(JSON.stringify({ error: 'unauthenticated' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  const userId = claims.claims.sub as string;

  let body: unknown;
  try { body = await req.json(); } catch { body = null; }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return new Response(JSON.stringify({ error: 'invalid_body', details: parsed.error.flatten() }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  const { checks, org_id } = parsed.data;

  const svc = createClient(url, service, { auth: { persistSession: false } });
  const decisions: Array<{ allow: boolean; reason: string; permission: string; cached: boolean }> = [];
  const cachePuts: Array<Record<string, unknown>> = [];
  const logRows: Array<Record<string, unknown>> = [];

  for (const c of checks) {
    const resourceJson = c.resource ?? {};
    const ctxJson = c.context ?? {};
    const cacheKey = await sha256Hex(
      JSON.stringify({ u: userId, p: c.permission, r: resourceJson, o: org_id ?? null }),
    );

    // Cache lookup
    const { data: cached } = await svc
      .from('authz_decision_cache')
      .select('decision, expires_at')
      .eq('cache_key', cacheKey)
      .maybeSingle();

    if (cached && new Date(cached.expires_at as string) > new Date()) {
      const dec = cached.decision as { allow: boolean; reason: string };
      decisions.push({
        allow: !!dec.allow,
        reason: dec.reason ?? 'cache_hit',
        permission: c.permission,
        cached: true,
      });
      continue;
    }

    const started = Date.now();
    const { data: allowData, error: rpcErr } = await svc.rpc('authz_has_permission', {
      _user: userId,
      _perm: c.permission,
      _resource: resourceJson,
      _ctx: ctxJson,
    });
    const latency = Date.now() - started;
    const allow = allowData === true;
    const reason = rpcErr
      ? `error:${rpcErr.message}`
      : allow ? 'permit' : 'deny_no_matching_role';

    decisions.push({ allow, reason, permission: c.permission, cached: false });

    const ttlMs = allow ? 60_000 : 15_000;
    cachePuts.push({
      cache_key: cacheKey,
      principal_id: userId,
      decision: { allow, reason, permission: c.permission },
      expires_at: new Date(Date.now() + ttlMs).toISOString(),
      tenant_id: org_id ?? null,
    });

    const hash = await sha256Hex(
      JSON.stringify({ cacheKey, allow, reason, ts: Date.now() }),
    );
    logRows.push({
      action: c.permission,
      actor_id: userId,
      attributes: { resource: resourceJson, context: ctxJson, source: 'authz-decide' },
      decision: allow ? 'allow' : 'deny',
      reason,
      tenant_id: org_id ?? null,
      matched_policy_ids: [],
      matched_role_ids: [],
      latency_ms: latency,
      hash,
    });
  }

  if (cachePuts.length) {
    svc.from('authz_decision_cache').upsert(cachePuts, { onConflict: 'cache_key' }).then(() => {});
  }
  if (logRows.length) {
    svc.from('authz_decision_log').insert(logRows).then(() => {});
  }

  return new Response(JSON.stringify({ decisions }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
