// SCIM 2.0 endpoint. RFC 7643/7644 subset: Users + Groups CRUD, filter eq,
// PATCH (add/remove/replace), ServiceProviderConfig, ResourceTypes, Schemas.
// Auth: Bearer <scim_token>. Token is hashed sha256 and stored per org.

import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { canInitializeProvisionedProfile, outOfScopeIds } from '../_shared/security-boundaries.ts';

type Ctx = { sb: SupabaseClient; orgId: string; tokenId: string; scopes: string[] };

const SCIM_JSON = 'application/scim+json';

function scimResp(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': SCIM_JSON },
  });
}

function scimError(status: number, detail: string, scimType?: string): Response {
  return scimResp(
    {
      schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'],
      status: String(status),
      detail,
      ...(scimType ? { scimType } : {}),
    },
    status,
  );
}

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function service(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
}

async function authenticate(req: Request): Promise<Ctx | Response> {
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.toLowerCase().startsWith('bearer ')) return scimError(401, 'Missing bearer token');
  const raw = auth.slice(7).trim();
  const hash = await sha256Hex(raw);
  const sb = service();
  const { data, error } = await sb
    .from('scim_tokens')
    .select('id, org_id, scopes, revoked_at')
    .eq('token_hash', hash)
    .maybeSingle();
  if (error || !data || data.revoked_at) return scimError(401, 'Invalid token');
  // fire-and-forget last_used_at
  sb.from('scim_tokens').update({ last_used_at: new Date().toISOString() }).eq('id', data.id).then(() => {});
  return { sb, orgId: data.org_id as string, tokenId: data.id as string, scopes: (data.scopes as string[]) ?? [] };
}

function requireScope(ctx: Ctx, scope: string): Response | null {
  if (!ctx.scopes.includes(scope)) return scimError(403, `Missing scope: ${scope}`);
  return null;
}

/* -------- Resource mappers -------- */

type MemberRow = {
  id: string;
  user_id: string;
  role: string;
  scim_external_id: string | null;
  scim_active: boolean;
  created_at: string;
  updated_at: string;
  profiles: { email: string | null; full_name: string | null } | null;
};

function userToScim(m: MemberRow, base: string): Record<string, unknown> {
  const [given, ...rest] = (m.profiles?.full_name ?? '').split(' ');
  return {
    schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
    id: m.id,
    externalId: m.scim_external_id ?? undefined,
    userName: m.profiles?.email ?? m.user_id,
    active: m.scim_active,
    name: m.profiles?.full_name
      ? { formatted: m.profiles.full_name, givenName: given, familyName: rest.join(' ') || undefined }
      : undefined,
    emails: m.profiles?.email ? [{ value: m.profiles.email, primary: true }] : [],
    meta: {
      resourceType: 'User',
      created: m.created_at,
      lastModified: m.updated_at,
      location: `${base}/Users/${m.id}`,
    },
  };
}

function groupToScim(
  g: { id: string; display_name: string; external_id: string | null; created_at: string; updated_at: string },
  members: { value: string; display?: string }[],
  base: string,
): Record<string, unknown> {
  return {
    schemas: ['urn:ietf:params:scim:schemas:core:2.0:Group'],
    id: g.id,
    externalId: g.external_id ?? undefined,
    displayName: g.display_name,
    members,
    meta: {
      resourceType: 'Group',
      created: g.created_at,
      lastModified: g.updated_at,
      location: `${base}/Groups/${g.id}`,
    },
  };
}

/* -------- Filter (very small subset: attr eq "value") -------- */

function parseFilter(filter: string | null): { attr: string; value: string } | null {
  if (!filter) return null;
  const m = filter.match(/^\s*(\w+)\s+eq\s+"([^"]+)"\s*$/i);
  return m ? { attr: m[1], value: m[2] } : null;
}

/* -------- Users -------- */

async function findOrCreateUserByEmail(
  sb: SupabaseClient,
  email: string,
): Promise<{ userId: string; newlyCreated: boolean } | null> {
  // Find profile by email
  const { data: prof } = await sb.from('profiles').select('id').eq('email', email).maybeSingle();
  if (prof) return { userId: prof.id as string, newlyCreated: false };
  // Create a Supabase auth user via admin API (invite-style, no email)
  const { data: created, error } = await sb.auth.admin.createUser({
    email,
    email_confirm: false,
  });
  if (error) {
    console.error('scim_create_auth_user_failed', error);
    return null;
  }
  const userId = created.user?.id;
  return userId ? { userId, newlyCreated: true } : null;
}

async function listUsers(ctx: Ctx, url: URL, base: string): Promise<Response> {
  const gate = requireScope(ctx, 'users:read');
  if (gate) return gate;
  const startIndex = Math.max(1, Number(url.searchParams.get('startIndex') ?? 1));
  const count = Math.min(200, Number(url.searchParams.get('count') ?? 100));
  const filter = parseFilter(url.searchParams.get('filter'));

  let q = ctx.sb
    .from('org_memberships')
    .select('id, user_id, role, scim_external_id, scim_active, created_at, updated_at, profiles:profiles!inner(email, full_name)', {
      count: 'exact',
    })
    .eq('org_id', ctx.orgId);

  if (filter?.attr === 'userName') q = q.eq('profiles.email', filter.value);
  if (filter?.attr === 'externalId') q = q.eq('scim_external_id', filter.value);
  if (filter?.attr === 'active') q = q.eq('scim_active', filter.value === 'true');

  q = q.range(startIndex - 1, startIndex - 1 + count - 1);
  const { data, error, count: total } = await q;
  if (error) return scimError(500, error.message);

  return scimResp({
    schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
    totalResults: total ?? 0,
    startIndex,
    itemsPerPage: data?.length ?? 0,
    Resources: (data ?? []).map((r) => userToScim(r as unknown as MemberRow, base)),
  });
}

async function getUser(ctx: Ctx, id: string, base: string): Promise<Response> {
  const gate = requireScope(ctx, 'users:read');
  if (gate) return gate;
  const { data, error } = await ctx.sb
    .from('org_memberships')
    .select('id, user_id, role, scim_external_id, scim_active, created_at, updated_at, profiles:profiles!inner(email, full_name)')
    .eq('org_id', ctx.orgId)
    .eq('id', id)
    .maybeSingle();
  if (error) return scimError(500, error.message);
  if (!data) return scimError(404, 'User not found');
  return scimResp(userToScim(data as unknown as MemberRow, base));
}

async function createUser(ctx: Ctx, body: any, base: string): Promise<Response> {
  const gate = requireScope(ctx, 'users:write');
  if (gate) return gate;
  const email = String(body?.userName ?? body?.emails?.[0]?.value ?? '').toLowerCase().trim();
  if (!email) return scimError(400, 'userName (email) required', 'invalidValue');
  const externalId = body?.externalId ?? null;
  const active = body?.active !== false;
  const fullName =
    body?.name?.formatted ?? ([body?.name?.givenName, body?.name?.familyName].filter(Boolean).join(' ') || null);

  const provisioned = await findOrCreateUserByEmail(ctx.sb, email);
  if (!provisioned) return scimError(500, 'Failed to provision user');
  const userId = provisioned.userId;

  // Only initialize the global profile for a user created by this request.
  if (canInitializeProvisionedProfile(provisioned.newlyCreated)) {
    await ctx.sb.from('profiles').upsert({ id: userId, email, full_name: fullName }, { onConflict: 'id' });
  }

  // Existing membership?
  const { data: existing } = await ctx.sb
    .from('org_memberships')
    .select('id')
    .eq('org_id', ctx.orgId)
    .eq('user_id', userId)
    .maybeSingle();

  let membershipId: string;
  if (existing) {
    const { data, error } = await ctx.sb
      .from('org_memberships')
      .update({ scim_external_id: externalId, scim_active: active, scim_managed: true, accepted_at: new Date().toISOString() })
      .eq('id', existing.id)
      .select('id')
      .single();
    if (error) return scimError(409, error.message);
    membershipId = data.id;
  } else {
    const { data, error } = await ctx.sb
      .from('org_memberships')
      .insert({
        org_id: ctx.orgId,
        user_id: userId,
        role: 'member',
        scim_external_id: externalId,
        scim_active: active,
        scim_managed: true,
        accepted_at: new Date().toISOString(),
      })
      .select('id')
      .single();
    if (error) return scimError(409, error.message);
    membershipId = data.id;
  }

  await emitOutbox(ctx, 'user.provisioned', { membership_id: membershipId, user_id: userId, email });

  return getUser(ctx, membershipId, base);
}

async function replaceUser(ctx: Ctx, id: string, body: any, base: string): Promise<Response> {
  const gate = requireScope(ctx, 'users:write');
  if (gate) return gate;
  const active = body?.active !== false;
  const externalId = body?.externalId ?? null;
  const { data: m, error: e0 } = await ctx.sb
    .from('org_memberships')
    .update({ scim_active: active, scim_external_id: externalId, scim_managed: true })
    .eq('org_id', ctx.orgId)
    .eq('id', id)
    .select('user_id')
    .maybeSingle();
  if (e0) return scimError(500, e0.message);
  if (!m) return scimError(404, 'User not found');
  await emitOutbox(ctx, 'user.updated', { membership_id: id, active });
  return getUser(ctx, id, base);
}

async function patchUser(ctx: Ctx, id: string, body: any, base: string): Promise<Response> {
  const gate = requireScope(ctx, 'users:write');
  if (gate) return gate;
  const ops = Array.isArray(body?.Operations) ? body.Operations : [];
  const patch: Record<string, unknown> = {};
  for (const op of ops) {
    const path = String(op?.path ?? '').toLowerCase();
    const val = op?.value;
    if (path === 'active' || (val && typeof val === 'object' && 'active' in val)) {
      patch.scim_active = path === 'active' ? Boolean(val) : Boolean(val.active);
    }
    if (path === 'externalid') patch.scim_external_id = String(val);
  }
  if (Object.keys(patch).length === 0) return getUser(ctx, id, base);
  const { data, error } = await ctx.sb
    .from('org_memberships')
    .update(patch)
    .eq('org_id', ctx.orgId)
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) return scimError(500, error.message);
  if (!data) return scimError(404, 'User not found');
  await emitOutbox(ctx, 'user.updated', { membership_id: id, patch });
  return getUser(ctx, id, base);
}

async function deleteUser(ctx: Ctx, id: string): Promise<Response> {
  const gate = requireScope(ctx, 'users:write');
  if (gate) return gate;
  // Soft-deprovision: mark inactive (RFC allows either)
  const { data, error } = await ctx.sb
    .from('org_memberships')
    .update({ scim_active: false })
    .eq('org_id', ctx.orgId)
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) return scimError(500, error.message);
  if (!data) return scimError(404, 'User not found');
  await emitOutbox(ctx, 'user.deprovisioned', { membership_id: id });
  return new Response(null, { status: 204, headers: corsHeaders });
}

/* -------- Groups -------- */

async function loadGroupMembers(sb: SupabaseClient, groupId: string): Promise<{ value: string; display?: string }[]> {
  const { data } = await sb
    .from('scim_group_members')
    .select('membership_id, org_memberships!inner(id, profiles:profiles!inner(email))')
    .eq('group_id', groupId);
  return (data ?? []).map((r: any) => ({ value: r.membership_id, display: r.org_memberships?.profiles?.email }));
}

async function validateGroupMemberIds(ctx: Ctx, ids: string[]): Promise<Response | null> {
  if (ids.some((id) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) {
    return scimError(400, 'Invalid group member ID', 'invalidValue');
  }
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) return null;
  const { data, error } = await ctx.sb
    .from('org_memberships')
    .select('id')
    .eq('org_id', ctx.orgId)
    .in('id', uniqueIds);
  if (error) return scimError(500, error.message);
  if (outOfScopeIds(uniqueIds, (data ?? []).map((row: { id: string }) => row.id)).length > 0) {
    return scimError(400, 'Group members must belong to this organization', 'invalidValue');
  }
  return null;
}

async function listGroups(ctx: Ctx, url: URL, base: string): Promise<Response> {
  const gate = requireScope(ctx, 'groups:read');
  if (gate) return gate;
  const startIndex = Math.max(1, Number(url.searchParams.get('startIndex') ?? 1));
  const count = Math.min(200, Number(url.searchParams.get('count') ?? 100));
  const filter = parseFilter(url.searchParams.get('filter'));
  let q = ctx.sb
    .from('scim_groups')
    .select('id, display_name, external_id, created_at, updated_at', { count: 'exact' })
    .eq('org_id', ctx.orgId);
  if (filter?.attr === 'displayName') q = q.eq('display_name', filter.value);
  if (filter?.attr === 'externalId') q = q.eq('external_id', filter.value);
  q = q.range(startIndex - 1, startIndex - 1 + count - 1);
  const { data, error, count: total } = await q;
  if (error) return scimError(500, error.message);
  const resources = await Promise.all(
    (data ?? []).map(async (g) => groupToScim(g, await loadGroupMembers(ctx.sb, g.id), base)),
  );
  return scimResp({
    schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
    totalResults: total ?? 0,
    startIndex,
    itemsPerPage: resources.length,
    Resources: resources,
  });
}

async function getGroup(ctx: Ctx, id: string, base: string): Promise<Response> {
  const gate = requireScope(ctx, 'groups:read');
  if (gate) return gate;
  const { data, error } = await ctx.sb
    .from('scim_groups')
    .select('id, display_name, external_id, created_at, updated_at')
    .eq('org_id', ctx.orgId)
    .eq('id', id)
    .maybeSingle();
  if (error) return scimError(500, error.message);
  if (!data) return scimError(404, 'Group not found');
  return scimResp(groupToScim(data, await loadGroupMembers(ctx.sb, id), base));
}

async function createGroup(ctx: Ctx, body: any, base: string): Promise<Response> {
  const gate = requireScope(ctx, 'groups:write');
  if (gate) return gate;
  const displayName = String(body?.displayName ?? '').trim();
  if (!displayName) return scimError(400, 'displayName required', 'invalidValue');
  const members = Array.isArray(body?.members) ? body.members : [];
  const rawMemberIds = members.map((member: any) => member?.value);
  if (rawMemberIds.some((id: unknown) => typeof id !== 'string')) {
    return scimError(400, 'Invalid group member ID', 'invalidValue');
  }
  const memberIds = rawMemberIds as string[];
  const memberScopeError = await validateGroupMemberIds(ctx, memberIds);
  if (memberScopeError) return memberScopeError;
  const { data, error } = await ctx.sb
    .from('scim_groups')
    .insert({ org_id: ctx.orgId, display_name: displayName, external_id: body?.externalId ?? null })
    .select('id')
    .single();
  if (error) return scimError(409, error.message);
  if (memberIds.length) {
    await ctx.sb.from('scim_group_members').insert(memberIds.map((mid) => ({ group_id: data.id, membership_id: mid })));
  }
  await emitOutbox(ctx, 'group.created', { group_id: data.id, display_name: displayName });
  return getGroup(ctx, data.id, base);
}

async function patchGroup(ctx: Ctx, id: string, body: any, base: string): Promise<Response> {
  const gate = requireScope(ctx, 'groups:write');
  if (gate) return gate;
  const ops = Array.isArray(body?.Operations) ? body.Operations : [];
  const { data: group, error: groupError } = await ctx.sb
    .from('scim_groups')
    .select('id')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .maybeSingle();
  if (groupError) return scimError(500, groupError.message);
  if (!group) return scimError(404, 'Group not found');

  for (const op of ops) {
    const path = String(op?.path ?? '').toLowerCase();
    const rawOp = String(op?.op ?? '').toLowerCase();
    if (!path.startsWith('members') || !['add', 'replace'].includes(rawOp) || !Array.isArray(op?.value)) continue;
    const rawMemberIds = op.value.map((member: any) => member?.value);
    if (rawMemberIds.some((memberId: unknown) => typeof memberId !== 'string')) {
      return scimError(400, 'Invalid group member ID', 'invalidValue');
    }
    const memberScopeError = await validateGroupMemberIds(ctx, rawMemberIds as string[]);
    if (memberScopeError) return memberScopeError;
  }

  for (const op of ops) {
    const rawOp = String(op?.op ?? '').toLowerCase();
    const path = String(op?.path ?? '').toLowerCase();
    const val = op?.value;
    if (path === 'displayname') {
      await ctx.sb.from('scim_groups').update({ display_name: String(val) }).eq('id', id).eq('org_id', ctx.orgId);
    } else if (path.startsWith('members')) {
      if (rawOp === 'add' && Array.isArray(val)) {
        const rows = val.map((m: any) => ({ group_id: id, membership_id: m.value as string }));
        if (rows.length) await ctx.sb.from('scim_group_members').upsert(rows, { onConflict: 'group_id,membership_id' });
      } else if (rawOp === 'remove') {
        // path can be `members[value eq "id"]`
        const m = path.match(/value eq "([^"]+)"/);
        if (m) {
          await ctx.sb.from('scim_group_members').delete().eq('group_id', id).eq('membership_id', m[1]);
        } else if (Array.isArray(val)) {
          for (const v of val) {
            await ctx.sb.from('scim_group_members').delete().eq('group_id', id).eq('membership_id', String(v.value));
          }
        }
      } else if (rawOp === 'replace' && Array.isArray(val)) {
        await ctx.sb.from('scim_group_members').delete().eq('group_id', id);
        const rows = val.map((m: any) => ({ group_id: id, membership_id: m.value as string }));
        if (rows.length) await ctx.sb.from('scim_group_members').insert(rows);
      }
    }
  }
  await emitOutbox(ctx, 'group.updated', { group_id: id });
  return getGroup(ctx, id, base);
}

async function deleteGroup(ctx: Ctx, id: string): Promise<Response> {
  const gate = requireScope(ctx, 'groups:write');
  if (gate) return gate;
  const { data, error } = await ctx.sb
    .from('scim_groups')
    .delete()
    .eq('org_id', ctx.orgId)
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) return scimError(500, error.message);
  if (!data) return scimError(404, 'Group not found');
  await emitOutbox(ctx, 'group.deleted', { group_id: id });
  return new Response(null, { status: 204, headers: corsHeaders });
}

/* -------- Outbox emission -------- */
async function emitOutbox(ctx: Ctx, event: string, payload: Record<string, unknown>): Promise<void> {
  try {
    await ctx.sb.from('outbox_events').insert({
      aggregate_type: 'org',
      aggregate_id: ctx.orgId,
      org_id: ctx.orgId,
      topic: `scim.${event}`,
      payload: { org_id: ctx.orgId, ...payload },
    });
  } catch (err) {
    console.error('scim_outbox_failed', err);
  }
}

/* -------- Discovery documents -------- */

function serviceProviderConfig(base: string): Response {
  return scimResp({
    schemas: ['urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig'],
    documentationUri: 'https://thedoctools.com/docs/scim',
    patch: { supported: true },
    bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 },
    filter: { supported: true, maxResults: 200 },
    changePassword: { supported: false },
    sort: { supported: false },
    etag: { supported: false },
    authenticationSchemes: [
      { type: 'oauthbearertoken', name: 'OAuth Bearer Token', description: 'SCIM token', primary: true },
    ],
    meta: { resourceType: 'ServiceProviderConfig', location: `${base}/ServiceProviderConfig` },
  });
}

function resourceTypes(base: string): Response {
  return scimResp({
    schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
    totalResults: 2,
    Resources: [
      {
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:ResourceType'],
        id: 'User',
        name: 'User',
        endpoint: '/Users',
        schema: 'urn:ietf:params:scim:schemas:core:2.0:User',
        meta: { location: `${base}/ResourceTypes/User`, resourceType: 'ResourceType' },
      },
      {
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:ResourceType'],
        id: 'Group',
        name: 'Group',
        endpoint: '/Groups',
        schema: 'urn:ietf:params:scim:schemas:core:2.0:Group',
        meta: { location: `${base}/ResourceTypes/Group`, resourceType: 'ResourceType' },
      },
    ],
  });
}

function schemas(): Response {
  return scimResp({
    schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'],
    totalResults: 2,
    Resources: [
      { id: 'urn:ietf:params:scim:schemas:core:2.0:User', name: 'User' },
      { id: 'urn:ietf:params:scim:schemas:core:2.0:Group', name: 'Group' },
    ],
  });
}

/* -------- Router -------- */

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const url = new URL(req.url);
  // strip supabase function prefix, e.g. /functions/v1/scim-v2/Users
  const path = url.pathname.replace(/^.*\/scim-v2/, '') || '/';
  const base = `${url.origin}${url.pathname.split('/scim-v2')[0]}/scim-v2`;

  const authed = await authenticate(req);
  if (authed instanceof Response) return authed;
  const ctx = authed;

  try {
    // Discovery
    if (req.method === 'GET' && path === '/ServiceProviderConfig') return serviceProviderConfig(base);
    if (req.method === 'GET' && path === '/ResourceTypes') return resourceTypes(base);
    if (req.method === 'GET' && path === '/Schemas') return schemas();

    // Users
    if (path === '/Users' && req.method === 'GET') return await listUsers(ctx, url, base);
    if (path === '/Users' && req.method === 'POST') return await createUser(ctx, await req.json(), base);
    const userMatch = path.match(/^\/Users\/([^/]+)$/);
    if (userMatch) {
      const id = userMatch[1];
      if (req.method === 'GET') return await getUser(ctx, id, base);
      if (req.method === 'PUT') return await replaceUser(ctx, id, await req.json(), base);
      if (req.method === 'PATCH') return await patchUser(ctx, id, await req.json(), base);
      if (req.method === 'DELETE') return await deleteUser(ctx, id);
    }

    // Groups
    if (path === '/Groups' && req.method === 'GET') return await listGroups(ctx, url, base);
    if (path === '/Groups' && req.method === 'POST') return await createGroup(ctx, await req.json(), base);
    const groupMatch = path.match(/^\/Groups\/([^/]+)$/);
    if (groupMatch) {
      const id = groupMatch[1];
      if (req.method === 'GET') return await getGroup(ctx, id, base);
      if (req.method === 'PATCH') return await patchGroup(ctx, id, await req.json(), base);
      if (req.method === 'DELETE') return await deleteGroup(ctx, id);
    }

    return scimError(404, `Not found: ${req.method} ${path}`);
  } catch (err) {
    console.error('scim_unhandled', err);
    return scimError(500, err instanceof Error ? err.message : 'Internal error');
  }
});
