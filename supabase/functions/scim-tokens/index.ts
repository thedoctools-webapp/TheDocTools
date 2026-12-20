// SCIM token management: list, create (returns raw token once), revoke.
// Called by org admins from the admin dashboard.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { getCaller, callerClient, isOrgAdmin, problem, ok, auditLog, serviceClient } from '../_shared/authz.ts';
import { hasVerifiedAdminSession } from '../_shared/security-boundaries.ts';

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `scim_${b64}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const caller = await getCaller(req);
  if (!caller) return problem(401, 'unauthorized', 'Not authenticated');
  const sb = callerClient(req);

  const url = new URL(req.url);
  const orgId = url.searchParams.get('org_id');
  if (!orgId) return problem(400, 'bad_request', 'org_id required');
  const admin = await isOrgAdmin(sb, caller.userId, orgId);
  if (!admin && !caller.isPlatformAdmin) return problem(403, 'forbidden', 'Org admin required');
  // Creating or revoking a token is a platform decision: it needs a platform
  // administrator signed in with two-step verification. Org admins can list.
  if (req.method !== 'GET' && !hasVerifiedAdminSession(caller.isPlatformAdmin, req.headers.get('Authorization'))) {
    return problem(403, 'forbidden', 'Platform administrator with two-step verification required');
  }

  try {
    if (req.method === 'GET') {
      const { data, error } = await sb
        .from('scim_tokens')
        .select('id, name, token_prefix, scopes, last_used_at, revoked_at, created_at')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false });
      if (error) return problem(500, 'db_error', error.message);
      return ok({ tokens: data ?? [] });
    }

    if (req.method === 'POST') {
      const body = await req.json().catch(() => ({}));
      const name = String(body?.name ?? '').trim();
      const scopes: string[] = Array.isArray(body?.scopes)
        ? body.scopes
        : ['users:read', 'users:write', 'groups:read', 'groups:write'];
      if (!name) return problem(400, 'bad_request', 'name required');
      const raw = randomToken();
      const hash = await sha256Hex(raw);
      const prefix = raw.slice(0, 12);
      const svc = serviceClient();
      const { data, error } = await svc
        .from('scim_tokens')
        .insert({
          org_id: orgId,
          name,
          token_hash: hash,
          token_prefix: prefix,
          scopes,
          created_by: caller.userId,
        })
        .select('id')
        .single();
      if (error) return problem(500, 'db_error', error.message);
      await auditLog(caller.userId, 'scim_token.created', 'scim_token', data.id, { name, scopes, org_id: orgId }, req);
      return ok({ id: data.id, token: raw, prefix, name, scopes }, 201);
    }

    if (req.method === 'DELETE') {
      const id = url.searchParams.get('id');
      if (!id) return problem(400, 'bad_request', 'id required');
      const { error } = await serviceClient()
        .from('scim_tokens')
        .update({ revoked_at: new Date().toISOString() })
        .eq('id', id)
        .eq('org_id', orgId);
      if (error) return problem(500, 'db_error', error.message);
      await auditLog(caller.userId, 'scim_token.revoked', 'scim_token', id, { org_id: orgId }, req);
      return ok({ revoked: true });
    }

    return problem(405, 'method_not_allowed', `Method ${req.method} not allowed`);
  } catch (err) {
    console.error('scim_tokens_error', err);
    return problem(500, 'internal_error', err instanceof Error ? err.message : 'Internal error');
  }
});
