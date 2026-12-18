// Shared authz helpers for admin edge functions.
// Zero business logic. Just: identify caller, check role, emit audit + problem responses.

import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { authenticateCronRequest } from './cron-auth.ts';
import { recordedAddress } from "./rate-limit-policy.ts";

export type Caller = {
  userId: string;
  email: string | null;
  isPlatformAdmin: boolean;
  isPlatformModerator: boolean;
};

/** Build a Supabase client that impersonates the caller (respects RLS). */
export function callerClient(req: Request): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const auth = req.headers.get('Authorization') ?? '';
  return createClient(url, anon, { global: { headers: { Authorization: auth } } });
}

/** Service-role client for privileged operations (audit writes, service reads). */
export function serviceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL')!;
  const srv = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  return createClient(url, srv, { auth: { persistSession: false } });
}

export async function getCaller(req: Request): Promise<Caller | null> {
  const sb = callerClient(req);
  const { data: { user }, error } = await sb.auth.getUser();
  if (error || !user) return null;
  const [{ data: adminFlag }, { data: superAdminFlag }, { data: modFlag }] = await Promise.all([
    sb.rpc('has_role', { _user_id: user.id, _role: 'admin' }),
    sb.rpc('has_role', { _user_id: user.id, _role: 'super_admin' }),
    sb.rpc('has_role', { _user_id: user.id, _role: 'moderator' }),
  ]);
  return {
    userId: user.id,
    email: user.email ?? null,
    isPlatformAdmin: adminFlag === true || superAdminFlag === true,
    isPlatformModerator: modFlag === true,
  };
}

export async function isOrgAdmin(sb: SupabaseClient, userId: string, orgId: string): Promise<boolean> {
  const { data } = await sb.rpc('is_org_admin', { _user: userId, _org: orgId });
  return data === true;
}

export async function isOrgMember(sb: SupabaseClient, userId: string, orgId: string): Promise<boolean> {
  const { data } = await sb.rpc('is_org_member', { _user: userId, _org: orgId });
  return data === true;
}

/** RFC 7807 Problem+JSON response. */
export function problem(status: number, code: string, detail: string, extra: Record<string, unknown> = {}): Response {
  return new Response(
    JSON.stringify({
      type: `https://thedoctools.com/problems/${code}`,
      title: code,
      status,
      detail,
      ...extra,
    }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/problem+json' } },
  );
}

export function ok(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Write an audit row using service-role. Fire-and-forget on the happy path. */
export async function auditLog(
  actorId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  diff: unknown,
  req: Request,
): Promise<void> {
  try {
    const svc = serviceClient();
    const ip = recordedAddress(req.headers);
    const ua = req.headers.get('user-agent') ?? null;
    await svc.from('audit_logs').insert({
      actor_id: actorId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      diff: (diff ?? {}) as Record<string, unknown>,
      ip_address: ip,
      user_agent: ua,
    });
    // Fan the audited action out to the outbox so it can drive webhooks.
    const d = (diff ?? {}) as Record<string, unknown>;
    const orgId = (d.org_id as string | undefined) ?? null;
    await svc.from('outbox_events').insert({
      topic: action,
      aggregate_type: entityType,
      aggregate_id: entityId,
      org_id: orgId,
      payload: { actor_id: actorId, entity_id: entityId, ...d },
    });
  } catch (err) {
    console.error('audit_log_failed', err);
  }
}

/** Emit an outbox event directly (for non-audited flows like security events). */
export async function emitEvent(
  topic: string,
  payload: Record<string, unknown>,
  opts: { orgId?: string | null; aggregateType?: string; aggregateId?: string | null } = {},
): Promise<void> {
  try {
    const svc = serviceClient();
    await svc.from('outbox_events').insert({
      topic,
      aggregate_type: opts.aggregateType ?? 'system',
      aggregate_id: opts.aggregateId ?? null,
      org_id: opts.orgId ?? null,
      payload,
    });
  } catch (err) {
    console.error('outbox_emit_failed', err);
  }
}

/** Emit a security event, fanning out to every org the user belongs to. */
export async function emitSecurityEvent(
  userId: string,
  topic: string,
  payload: Record<string, unknown>,
): Promise<void> {
  try {
    const svc = serviceClient();
    const { data: memberships } = await svc
      .from('org_memberships')
      .select('org_id')
      .eq('user_id', userId);
    const orgs = (memberships ?? []).map((m) => m.org_id as string);
    const base = {
      topic,
      aggregate_type: 'user',
      aggregate_id: userId,
      payload: { user_id: userId, ...payload },
    };
    if (orgs.length === 0) {
      await svc.from('outbox_events').insert(base);
    } else {
      await svc.from('outbox_events').insert(orgs.map((org_id) => ({ ...base, org_id })));
    }
  } catch (err) {
    console.error('security_event_emit_failed', err);
  }
}


export function requirePlatformAdmin(caller: Caller | null): Response | null {
  if (!caller) return problem(401, 'unauthenticated', 'Sign in required.');
  if (!caller.isPlatformAdmin) return problem(403, 'forbidden', 'Platform admin role required.');
  return null;
}

export async function requirePlatformAdminRequest(req: Request): Promise<Response | null> {
  return requirePlatformAdmin(await getCaller(req));
}

/** Accept either the managed scheduler credential or a verified platform admin. */
export async function requirePlatformAdminOrCronRequest(req: Request): Promise<Response | null> {
  const cronDenied = authenticateCronRequest(req);
  if (!cronDenied) return null;

  const caller = await getCaller(req);
  if (caller?.isPlatformAdmin) return null;
  if (cronDenied.status === 500) return cronDenied;
  return requirePlatformAdmin(caller);
}

export function canDecideWorkflowApproval(input: {
  userId: string;
  approverId: string | null;
  matchesApproverRole: boolean;
  isPlatformAdmin: boolean;
}): boolean {
  return input.isPlatformAdmin || input.approverId === input.userId || input.matchesApproverRole;
}

export function requireCaller(caller: Caller | null): Response | null {
  if (!caller) return problem(401, 'unauthenticated', 'Sign in required.');
  return null;
}

/** Random opaque token (base64url, ~256 bits). */
export function randomToken(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return btoa(String.fromCharCode(...buf)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
