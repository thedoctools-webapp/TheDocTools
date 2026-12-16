// Admin directory dispatcher. Handles orgs, workspaces, teams, departments,
// memberships, invitations, and audit reads. Authz layered:
//   - platform admin: full access
//   - org admin/owner: writes inside their org (also enforced by RLS)
//   - org member: reads inside their org (RLS)
// Every mutation writes audit_logs and (best-effort) outbox_events.

import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { orgMembershipChangeProblem, pendingInviteProblem } from '../_shared/security-boundaries.ts';
import {
  getCaller,
  callerClient,
  serviceClient,
  isOrgAdmin,
  problem,
  ok,
  auditLog,
  emitEvent,
  requireCaller,
  requirePlatformAdmin,
  randomToken,
  sha256Hex,
} from '../_shared/authz.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const resource = url.searchParams.get('resource') ?? '';
    const action = url.searchParams.get('action') ?? 'list';

    const caller = await getCaller(req);
    const authErr = requireCaller(caller);
    if (authErr) return authErr;

    const body = req.method !== 'GET' && req.headers.get('content-length') !== '0'
      ? await req.json().catch(() => ({}))
      : {};

    // Route dispatch
    switch (`${resource}:${action}`) {
      // Orgs
      case 'orgs:list':          return await listOrgs(caller!, req);
      case 'orgs:get':           return await getOrg(caller!, req, body);
      case 'orgs:create':        return await createOrg(caller!, req, body);
      case 'orgs:update':        return await updateOrg(caller!, req, body);
      case 'orgs:delete':        return await deleteOrg(caller!, req, body);
      case 'orgs:restore':       return await restoreOrg(caller!, req, body);
      case 'orgs:transfer':      return await transferOrg(caller!, req, body);

      // Members
      case 'members:list':       return await listMembers(caller!, req, body);
      case 'members:setRole':    return await setMemberRole(caller!, req, body);
      case 'members:remove':     return await removeMember(caller!, req, body);

      // Workspaces
      case 'workspaces:list':    return await listWorkspaces(caller!, req, body);
      case 'workspaces:create':  return await createWorkspace(caller!, req, body);
      case 'workspaces:update':  return await updateWorkspace(caller!, req, body);
      case 'workspaces:delete':  return await deleteWorkspace(caller!, req, body);

      // Teams
      case 'teams:list':         return await listTeams(caller!, req, body);
      case 'teams:create':       return await createTeam(caller!, req, body);
      case 'teams:update':       return await updateTeam(caller!, req, body);
      case 'teams:delete':       return await deleteTeam(caller!, req, body);
      case 'team_members:add':   return await addTeamMember(caller!, req, body);
      case 'team_members:remove':return await removeTeamMember(caller!, req, body);

      // Departments
      case 'departments:list':   return await listDepartments(caller!, req, body);
      case 'departments:create': return await createDepartment(caller!, req, body);
      case 'departments:update': return await updateDepartment(caller!, req, body);
      case 'departments:delete': return await deleteDepartment(caller!, req, body);

      // Invitations
      case 'invitations:list':   return await listInvitations(caller!, req, body);
      case 'invitations:create': return await createInvitation(caller!, req, body);
      case 'invitations:resend': return await resendInvitation(caller!, req, body);
      case 'invitations:revoke': return await revokeInvitation(caller!, req, body);

      // Audit
      case 'audit:list':         return await listAudit(caller!, req, body);

      default:
        return problem(404, 'unknown_action', `Unknown resource/action: ${resource}/${action}`);
    }
  } catch (err) {
    console.error('admin-directory error', err);
    return problem(500, 'internal_error', err instanceof Error ? err.message : String(err));
  }
});

// ============ Orgs ============

async function listOrgs(caller: Awaited<ReturnType<typeof getCaller>>, req: Request): Promise<Response> {
  const sb = callerClient(req);
  const query = sb.from('orgs').select('id, slug, name, created_by, created_at, updated_at, deleted_at').order('created_at', { ascending: false }).limit(200);
  const { data, error } = caller!.isPlatformAdmin
    ? await query
    : await query.in('id', await orgIdsForUser(sb, caller!.userId));
  if (error) return problem(400, 'query_failed', error.message);
  return ok({ items: data ?? [] });
}

async function orgIdsForUser(sb: ReturnType<typeof callerClient>, userId: string): Promise<string[]> {
  const { data } = await sb.from('org_memberships').select('org_id').eq('user_id', userId);
  return (data ?? []).map((r: { org_id: string }) => r.org_id);
}

async function getOrg(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const { data: org, error } = await sb.from('orgs').select('*').eq('id', id).maybeSingle();
  if (error) return problem(400, 'query_failed', error.message);
  if (!org) return problem(404, 'not_found', 'org not found');
  return ok({ org });
}

const createOrgSchema = z.object({
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/, 'lowercase, digits, hyphens only'),
  name: z.string().trim().min(2).max(120),
});

async function createOrg(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const parsed = createOrgSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));
  const sb = callerClient(req);
  // Insert org
  const { data: org, error } = await sb.from('orgs').insert({
    slug: parsed.data.slug,
    name: parsed.data.name,
    created_by: caller!.userId,
  }).select().single();
  if (error) return problem(400, 'insert_failed', error.message);
  // Owner membership via service role (avoids RLS chicken-and-egg where the caller is not yet a member)
  const svc = serviceClient();
  const { error: memErr } = await svc.from('org_memberships').insert({
    org_id: org.id,
    user_id: caller!.userId,
    role: 'owner',
    accepted_at: new Date().toISOString(),
  });
  if (memErr) {
    console.error('owner_membership_failed', memErr);
    return problem(500, 'owner_membership_failed', memErr.message);
  }
  await auditLog(caller!.userId, 'org.created', 'org', org.id, { name: org.name, slug: org.slug }, req);
  await emitEvent('org.created', { org_id: org.id, actor_id: caller!.userId });
  return ok({ org }, 201);
}

const updateOrgSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(120).optional(),
});

async function updateOrg(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const parsed = updateOrgSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));
  const sb = callerClient(req);
  const patch: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) patch.name = parsed.data.name;
  patch.updated_at = new Date().toISOString();
  const { data, error } = await sb.from('orgs').update(patch).eq('id', parsed.data.id).select().maybeSingle();
  if (error) return problem(400, 'update_failed', error.message);
  if (!data) return problem(403, 'forbidden', 'not allowed or not found');
  await auditLog(caller!.userId, 'org.updated', 'org', data.id, patch, req);
  await emitEvent('org.updated', { org_id: data.id, actor_id: caller!.userId });
  return ok({ org: data });
}

async function deleteOrg(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const { data, error } = await sb.from('orgs').update({ deleted_at: new Date().toISOString() }).eq('id', id).select().maybeSingle();
  if (error) return problem(400, 'delete_failed', error.message);
  if (!data) return problem(403, 'forbidden', 'not allowed');
  await auditLog(caller!.userId, 'org.deletion_scheduled', 'org', id, {}, req);
  await emitEvent('org.deletion_scheduled', { org_id: id, actor_id: caller!.userId });
  return ok({ org: data });
}

async function restoreOrg(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const { data, error } = await sb.from('orgs').update({ deleted_at: null }).eq('id', id).select().maybeSingle();
  if (error) return problem(400, 'restore_failed', error.message);
  if (!data) return problem(403, 'forbidden', 'not allowed');
  await auditLog(caller!.userId, 'org.restored', 'org', id, {}, req);
  await emitEvent('org.restored', { org_id: id, actor_id: caller!.userId });
  return ok({ org: data });
}

/** The accepted organisation role of a user, read with the server credential. */
async function orgRoleOf(userId: string, orgId: string): Promise<string | null> {
  const { data } = await serviceClient().from('org_memberships')
    .select('role').eq('org_id', orgId).eq('user_id', userId).not('accepted_at', 'is', null).maybeSingle();
  return (data?.role as string | undefined) ?? null;
}

/** Refuses a membership change the caller's own role does not allow. */
async function membershipChangeRefusal(
  caller: Awaited<ReturnType<typeof getCaller>>,
  orgId: string,
  targetUserId: string,
  newRole: string | null,
): Promise<Response | null> {
  const reason = orgMembershipChangeProblem({
    actorRole: await orgRoleOf(caller!.userId, orgId),
    isPlatformAdmin: caller!.isPlatformAdmin,
    targetRole: await orgRoleOf(targetUserId, orgId),
    newRole,
  });
  if (reason === 'owner_only') return problem(403, 'forbidden', 'only the organization owner can do this');
  if (reason) return problem(403, 'forbidden', 'org admin required');
  return null;
}

const transferSchema = z.object({ org_id: z.string().uuid(), new_owner_user_id: z.string().uuid() });

async function transferOrg(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const parsed = transferSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));
  const sb = callerClient(req);
  const admin = await isOrgAdmin(sb, caller!.userId, parsed.data.org_id);
  if (!admin && !caller!.isPlatformAdmin) return problem(403, 'forbidden', 'org admin required');
  const refused = await membershipChangeRefusal(caller, parsed.data.org_id, parsed.data.new_owner_user_id, 'owner');
  if (refused) return refused;

  // Must be atomic: use service role.
  const svc = serviceClient();
  // Demote current owner(s) to admin
  const { error: demoteErr } = await svc.from('org_memberships')
    .update({ role: 'admin', updated_at: new Date().toISOString() })
    .eq('org_id', parsed.data.org_id).eq('role', 'owner');
  if (demoteErr) return problem(500, 'transfer_failed', demoteErr.message);
  // Ensure new owner exists as member, then promote
  await svc.from('org_memberships').upsert({
    org_id: parsed.data.org_id,
    user_id: parsed.data.new_owner_user_id,
    role: 'owner',
    accepted_at: new Date().toISOString(),
  }, { onConflict: 'org_id,user_id' });
  await auditLog(caller!.userId, 'org.ownership_transferred', 'org', parsed.data.org_id, { new_owner: parsed.data.new_owner_user_id }, req);
  await emitEvent('org.ownership_transferred', { org_id: parsed.data.org_id, new_owner_user_id: parsed.data.new_owner_user_id, actor_id: caller!.userId });
  return ok({ ok: true });
}

// ============ Members ============

async function listMembers(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const org_id = body?.org_id as string;
  if (!org_id) return problem(400, 'invalid_input', 'org_id required');
  const sb = callerClient(req);
  const { data, error } = await sb.from('org_memberships')
    .select('id, org_id, user_id, role, invited_by, accepted_at, created_at, updated_at')
    .eq('org_id', org_id)
    .order('created_at', { ascending: false });
  if (error) return problem(400, 'query_failed', error.message);
  return ok({ items: data ?? [] });
}

const setRoleSchema = z.object({
  org_id: z.string().uuid(),
  user_id: z.string().uuid(),
  role: z.enum(['owner', 'admin', 'editor', 'member', 'viewer']),
});

async function setMemberRole(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const parsed = setRoleSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));
  const sb = callerClient(req);
  const admin = await isOrgAdmin(sb, caller!.userId, parsed.data.org_id);
  if (!admin && !caller!.isPlatformAdmin) return problem(403, 'forbidden', 'org admin required');
  const refused = await membershipChangeRefusal(caller, parsed.data.org_id, parsed.data.user_id, parsed.data.role);
  if (refused) return refused;

  if (parsed.data.role === 'owner') {
    // Route through transfer for the owner slot to keep single-owner invariant.
    return await transferOrg(caller, req, { org_id: parsed.data.org_id, new_owner_user_id: parsed.data.user_id });
  }

  const svc = serviceClient();
  const { data, error } = await svc.from('org_memberships')
    .update({ role: parsed.data.role, updated_at: new Date().toISOString() })
    .eq('org_id', parsed.data.org_id).eq('user_id', parsed.data.user_id)
    .select().maybeSingle();
  if (error) return problem(400, 'update_failed', error.message);
  if (!data) return problem(404, 'not_found', 'membership not found');
  await auditLog(caller!.userId, 'org.role_assigned', 'org_membership', data.id, { role: parsed.data.role, user_id: parsed.data.user_id }, req);
  await emitEvent('org.role_assigned', { org_id: parsed.data.org_id, user_id: parsed.data.user_id, role: parsed.data.role, actor_id: caller!.userId });
  return ok({ membership: data });
}

async function removeMember(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const org_id = body?.org_id as string;
  const user_id = body?.user_id as string;
  if (!org_id || !user_id) return problem(400, 'invalid_input', 'org_id and user_id required');
  const sb = callerClient(req);
  const admin = await isOrgAdmin(sb, caller!.userId, org_id);
  if (!admin && !caller!.isPlatformAdmin) return problem(403, 'forbidden', 'org admin required');
  const refused = await membershipChangeRefusal(caller, org_id, user_id, null);
  if (refused) return refused;

  // Prevent removing the last owner
  const svc = serviceClient();
  const { data: existing } = await svc.from('org_memberships').select('role').eq('org_id', org_id).eq('user_id', user_id).maybeSingle();
  if (existing?.role === 'owner') {
    const { count } = await svc.from('org_memberships').select('id', { count: 'exact', head: true }).eq('org_id', org_id).eq('role', 'owner');
    if ((count ?? 0) <= 1) return problem(409, 'last_owner', 'Cannot remove the last owner. Transfer ownership first.');
  }

  const { error } = await svc.from('org_memberships').delete().eq('org_id', org_id).eq('user_id', user_id);
  if (error) return problem(400, 'delete_failed', error.message);
  await auditLog(caller!.userId, 'org.membership_removed', 'org_membership', null, { org_id, user_id }, req);
  await emitEvent('org.membership_removed', { org_id, user_id, actor_id: caller!.userId });
  return ok({ ok: true });
}

// ============ Workspaces ============

async function listWorkspaces(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const sb = callerClient(req);
  const org_id = body?.org_id as string | undefined;
  const q = sb.from('workspaces').select('id, name, owner_id, org_id, created_at, updated_at, deleted_at').order('created_at', { ascending: false }).limit(200);
  const { data, error } = org_id ? await q.eq('org_id', org_id) : await q;
  if (error) return problem(400, 'query_failed', error.message);
  return ok({ items: data ?? [] });
}

const createWsSchema = z.object({
  org_id: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
});

async function createWorkspace(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const parsed = createWsSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));
  const sb = callerClient(req);
  const admin = await isOrgAdmin(sb, caller!.userId, parsed.data.org_id);
  if (!admin && !caller!.isPlatformAdmin) return problem(403, 'forbidden', 'org admin required');
  const { data, error } = await sb.from('workspaces').insert({
    name: parsed.data.name,
    org_id: parsed.data.org_id,
    owner_id: caller!.userId,
  }).select().single();
  if (error) return problem(400, 'insert_failed', error.message);
  await auditLog(caller!.userId, 'workspace.created', 'workspace', data.id, { name: data.name, org_id: parsed.data.org_id }, req);
  await emitEvent('workspace.created', { workspace_id: data.id, org_id: parsed.data.org_id, actor_id: caller!.userId });
  return ok({ workspace: data }, 201);
}

async function updateWorkspace(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  const name = (body?.name as string | undefined)?.trim();
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (name) patch.name = name;
  const { data, error } = await sb.from('workspaces').update(patch).eq('id', id).select().maybeSingle();
  if (error) return problem(400, 'update_failed', error.message);
  if (!data) return problem(403, 'forbidden', 'not allowed');
  await auditLog(caller!.userId, 'workspace.updated', 'workspace', id, patch, req);
  return ok({ workspace: data });
}

async function deleteWorkspace(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const { data, error } = await sb.from('workspaces').update({ deleted_at: new Date().toISOString() }).eq('id', id).select().maybeSingle();
  if (error) return problem(400, 'delete_failed', error.message);
  if (!data) return problem(403, 'forbidden', 'not allowed');
  await auditLog(caller!.userId, 'workspace.deleted', 'workspace', id, {}, req);
  return ok({ ok: true });
}

// ============ Teams ============

async function listTeams(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const org_id = body?.org_id as string;
  if (!org_id) return problem(400, 'invalid_input', 'org_id required');
  const sb = callerClient(req);
  const [teams, members] = await Promise.all([
    sb.from('teams').select('*').eq('org_id', org_id).is('deleted_at', null).order('name'),
    sb.from('team_members').select('id, team_id, user_id, role, joined_at'),
  ]);
  if (teams.error) return problem(400, 'query_failed', teams.error.message);
  return ok({ items: teams.data ?? [], members: members.data ?? [] });
}

const createTeamSchema = z.object({
  org_id: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/),
  workspace_id: z.string().uuid().optional().nullable(),
  parent_team_id: z.string().uuid().optional().nullable(),
  description: z.string().max(500).optional().nullable(),
});

async function createTeam(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const parsed = createTeamSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));
  const sb = callerClient(req);
  const { data, error } = await sb.from('teams').insert({
    org_id: parsed.data.org_id,
    name: parsed.data.name,
    slug: parsed.data.slug,
    workspace_id: parsed.data.workspace_id ?? null,
    parent_team_id: parsed.data.parent_team_id ?? null,
    description: parsed.data.description ?? null,
    created_by: caller!.userId,
  }).select().single();
  if (error) return problem(400, 'insert_failed', error.message);
  await auditLog(caller!.userId, 'team.created', 'team', data.id, { name: data.name, slug: data.slug }, req);
  await emitEvent('team.created', { team_id: data.id, org_id: data.org_id, actor_id: caller!.userId });
  return ok({ team: data }, 201);
}

async function updateTeam(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const k of ['name', 'description', 'parent_team_id'] as const) {
    if (body?.[k] !== undefined) patch[k] = body[k];
  }
  const { data, error } = await sb.from('teams').update(patch).eq('id', id).select().maybeSingle();
  if (error) return problem(400, 'update_failed', error.message);
  if (!data) return problem(403, 'forbidden', 'not allowed');
  await auditLog(caller!.userId, 'team.updated', 'team', id, patch, req);
  return ok({ team: data });
}

async function deleteTeam(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const { data, error } = await sb.from('teams').update({ deleted_at: new Date().toISOString() }).eq('id', id).select().maybeSingle();
  if (error) return problem(400, 'delete_failed', error.message);
  if (!data) return problem(403, 'forbidden', 'not allowed');
  await auditLog(caller!.userId, 'team.deleted', 'team', id, {}, req);
  return ok({ ok: true });
}

const teamMemberSchema = z.object({
  team_id: z.string().uuid(),
  user_id: z.string().uuid(),
  role: z.enum(['lead', 'member', 'guest']).default('member'),
});

async function addTeamMember(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const parsed = teamMemberSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));
  const sb = callerClient(req);
  const { data, error } = await sb.from('team_members').upsert({
    team_id: parsed.data.team_id,
    user_id: parsed.data.user_id,
    role: parsed.data.role,
  }, { onConflict: 'team_id,user_id' }).select().single();
  if (error) return problem(400, 'insert_failed', error.message);
  await auditLog(caller!.userId, 'team.member_added', 'team_member', data.id, parsed.data, req);
  return ok({ member: data }, 201);
}

async function removeTeamMember(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const team_id = body?.team_id as string;
  const user_id = body?.user_id as string;
  if (!team_id || !user_id) return problem(400, 'invalid_input', 'team_id and user_id required');
  const sb = callerClient(req);
  const { error } = await sb.from('team_members').delete().eq('team_id', team_id).eq('user_id', user_id);
  if (error) return problem(400, 'delete_failed', error.message);
  await auditLog(caller!.userId, 'team.member_removed', 'team_member', null, { team_id, user_id }, req);
  return ok({ ok: true });
}

// ============ Departments ============

async function listDepartments(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const org_id = body?.org_id as string;
  if (!org_id) return problem(400, 'invalid_input', 'org_id required');
  const sb = callerClient(req);
  const { data, error } = await sb.from('departments').select('*').eq('org_id', org_id).is('deleted_at', null).order('name');
  if (error) return problem(400, 'query_failed', error.message);
  return ok({ items: data ?? [] });
}

const createDeptSchema = z.object({
  org_id: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().max(40).optional().nullable(),
  parent_department_id: z.string().uuid().optional().nullable(),
  cost_center: z.string().max(60).optional().nullable(),
  business_unit: z.string().max(60).optional().nullable(),
  manager_user_id: z.string().uuid().optional().nullable(),
});

async function createDepartment(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const parsed = createDeptSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));
  const sb = callerClient(req);
  const { data, error } = await sb.from('departments').insert(parsed.data).select().single();
  if (error) return problem(400, 'insert_failed', error.message);
  await auditLog(caller!.userId, 'department.created', 'department', data.id, { name: data.name }, req);
  return ok({ department: data }, 201);
}

async function updateDepartment(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const k of ['name', 'code', 'parent_department_id', 'cost_center', 'business_unit', 'manager_user_id'] as const) {
    if (body?.[k] !== undefined) patch[k] = body[k];
  }
  const { data, error } = await sb.from('departments').update(patch).eq('id', id).select().maybeSingle();
  if (error) return problem(400, 'update_failed', error.message);
  if (!data) return problem(403, 'forbidden', 'not allowed');
  await auditLog(caller!.userId, 'department.updated', 'department', id, patch, req);
  return ok({ department: data });
}

async function deleteDepartment(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const { data, error } = await sb.from('departments').update({ deleted_at: new Date().toISOString() }).eq('id', id).select().maybeSingle();
  if (error) return problem(400, 'delete_failed', error.message);
  if (!data) return problem(403, 'forbidden', 'not allowed');
  await auditLog(caller!.userId, 'department.deleted', 'department', id, {}, req);
  return ok({ ok: true });
}

// ============ Invitations ============

async function listInvitations(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const org_id = body?.org_id as string;
  if (!org_id) return problem(400, 'invalid_input', 'org_id required');
  const sb = callerClient(req);
  const { data, error } = await sb.from('invitations')
    .select('id, org_id, email, role, invited_by, expires_at, accepted_at, revoked_at, created_at')
    .eq('org_id', org_id)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) return problem(400, 'query_failed', error.message);
  return ok({ items: data ?? [] });
}

// The existing ceiling of one request, now applied to everything still unanswered.
const MAX_PENDING_ORG_INVITES = 500;
const inviteSchema = z.object({
  org_id: z.string().uuid(),
  emails: z.array(z.string().trim().email().max(255)).min(1).max(500),
  role: z.enum(['admin', 'editor', 'member', 'viewer']).default('member'),
  workspace_id: z.string().uuid().optional().nullable(),
  team_id: z.string().uuid().optional().nullable(),
});

async function createInvitation(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));
  const sb = callerClient(req);
  const admin = await isOrgAdmin(sb, caller!.userId, parsed.data.org_id);
  if (!admin && !caller!.isPlatformAdmin) return problem(403, 'forbidden', 'org admin required');

  // One unanswered invitation per address: repeats in the list are dropped and
  // an address still waiting on an earlier invitation is refused.
  const emails = [...new Set(parsed.data.emails.map((e) => e.toLowerCase()))];
  const { data: waiting, error: waitingErr } = await serviceClient().from('invitations')
    .select('email')
    .eq('org_id', parsed.data.org_id)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .limit(MAX_PENDING_ORG_INVITES + 1);
  if (waitingErr) return problem(500, 'db_error', 'could not check existing invitations');
  const waitingEmails = (waiting ?? []).map((r) => r.email);
  const repeated = emails.filter((e) => pendingInviteProblem(waitingEmails, e, Number.MAX_SAFE_INTEGER) === 'already_invited');
  if (repeated.length > 0) return problem(409, 'already_invited', `${repeated.length} address(es) already have an unanswered invitation`);
  if (waitingEmails.length + emails.length > MAX_PENDING_ORG_INVITES) {
    return problem(409, 'too_many_pending', `at most ${MAX_PENDING_ORG_INVITES} unanswered invitations per organisation`);
  }

  const rows: Array<Record<string, unknown>> = [];
  const tokens: Array<{ email: string; token: string }> = [];
  const expires = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  for (const email of emails) {
    const token = randomToken(32);
    const hash = await sha256Hex(token);
    rows.push({
      org_id: parsed.data.org_id,
      email: email.toLowerCase(),
      role: parsed.data.role,
      invited_by: caller!.userId,
      token_hash: hash,
      expires_at: expires,
      workspace_id: parsed.data.workspace_id ?? null,
      team_id: parsed.data.team_id ?? null,
    });
    tokens.push({ email: email.toLowerCase(), token });
  }
  const { data, error } = await sb.from('invitations').insert(rows).select();
  if (error) return problem(400, 'insert_failed', error.message);
  await auditLog(caller!.userId, 'invitation.sent', 'invitation', null, { org_id: parsed.data.org_id, count: rows.length }, req);
  await emitEvent('invitation.sent', { org_id: parsed.data.org_id, count: rows.length, actor_id: caller!.userId });
  return ok({ items: data ?? [], tokens }, 201);
}

async function resendInvitation(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const token = randomToken(32);
  const hash = await sha256Hex(token);
  const expires = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await sb.from('invitations').update({
    token_hash: hash,
    expires_at: expires,
    updated_at: new Date().toISOString(),
  }).eq('id', id).is('accepted_at', null).is('revoked_at', null).select().maybeSingle();
  if (error) return problem(400, 'update_failed', error.message);
  if (!data) return problem(404, 'not_found', 'invitation not found or not resendable');
  await auditLog(caller!.userId, 'invitation.resent', 'invitation', id, {}, req);
  return ok({ invitation: data, token });
}

async function revokeInvitation(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const id = body?.id as string;
  if (!id) return problem(400, 'invalid_input', 'id required');
  const sb = callerClient(req);
  const { data, error } = await sb.from('invitations').update({
    revoked_at: new Date().toISOString(),
    revoked_by: caller!.userId,
  }).eq('id', id).is('accepted_at', null).select().maybeSingle();
  if (error) return problem(400, 'update_failed', error.message);
  if (!data) return problem(404, 'not_found', 'invitation not found or already accepted');
  await auditLog(caller!.userId, 'invitation.revoked', 'invitation', id, {}, req);
  await emitEvent('invitation.revoked', { invitation_id: id, actor_id: caller!.userId });
  return ok({ invitation: data });
}

// ============ Audit ============

async function listAudit(caller: Awaited<ReturnType<typeof getCaller>>, req: Request, body: any): Promise<Response> {
  const platformErr = requirePlatformAdmin(caller);
  if (platformErr) return platformErr;
  const svc = serviceClient();
  let q = svc.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200);
  if (body?.entity_type) q = q.eq('entity_type', body.entity_type);
  if (body?.entity_id) q = q.eq('entity_id', body.entity_id);
  if (body?.actor_id) q = q.eq('actor_id', body.actor_id);
  const { data, error } = await q;
  if (error) return problem(400, 'query_failed', error.message);
  return ok({ items: data ?? [] });
}
