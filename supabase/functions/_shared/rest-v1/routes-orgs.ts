// Wave 1 | /v1/orgs + /v1/workspaces routes.
// Scoped to the caller: an authenticated user sees the orgs/workspaces
// where they have a membership row. No global list — that would be a
// tenant-isolation footgun.
import { admin, ServiceException } from "../service.ts";
import type { Caller } from "./caller.ts";
import { parsePagination, encodeCursor } from "./pagination.ts";
import { canPerform, requirePermission } from "./authz-enforce.ts";

function requireUser(caller: Caller): string {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  return caller.userId;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function handleListOrgs(url: URL, caller: Caller) {
  const userId = requireUser(caller);
  const { limit, cursor } = parsePagination(url, { limit: 25, max: 100 });

  // Fetch memberships → resolve orgs. Two-step avoids relying on FK joins
  // through the REST layer and keeps auth explicit.
  let mq = admin
    .from("org_memberships")
    .select("org_id, role, accepted_at")
    .eq("user_id", userId)
    .not("accepted_at", "is", null)
    .order("org_id", { ascending: true })
    .limit(limit + 1);
  if (cursor?.k === "org_id" && typeof cursor.v === "string") {
    mq = mq.gt("org_id", cursor.v);
  }
  const { data: mems, error: mErr } = await mq;
  if (mErr) throw new ServiceException({ code: "internal", message: mErr.message });

  const rows = mems ?? [];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const orgIds = page.map((m: any) => m.org_id);
  if (orgIds.length === 0) {
    return { items: [], meta: { limit, next_cursor: null, has_more: false } };
  }

  const { data: orgs, error: oErr } = await admin
    .from("orgs")
    .select("id, slug, name, created_at, updated_at")
    .in("id", orgIds)
    .is("deleted_at", null);
  if (oErr) throw new ServiceException({ code: "internal", message: oErr.message });

  const byId = new Map((orgs ?? []).map((o: any) => [o.id, o]));
  const items = page
    .map((m: any) => {
      const o = byId.get(m.org_id);
      return o ? { ...o, role: m.role } : null;
    })
    .filter(Boolean);

  const last = page.at(-1) as { org_id?: string } | undefined;
  const nextCursor =
    hasMore && last?.org_id ? encodeCursor({ k: "org_id", v: last.org_id }) : null;

  return { items, meta: { limit, next_cursor: nextCursor, has_more: hasMore } };
}

export async function handleGetOrg(id: string, caller: Caller) {
  const userId = requireUser(caller);
  if (!UUID_RE.test(id)) {
    throw new ServiceException({ code: "bad_request", message: "org id must be a UUID" });
  }
  const { data: mem } = await admin
    .from("org_memberships")
    .select("role, accepted_at")
    .eq("org_id", id)
    .eq("user_id", userId)
    .maybeSingle();

  // Authorization: either a legitimate accepted membership, or a global authz
  // permission (e.g. platform admins holding `orgs.view.all`). Deny if neither.
  const memberOk = !!mem && !!mem.accepted_at;
  if (!memberOk) {
    await requirePermission(caller, {
      permission: "orgs.view.all",
      resource: { org_id: id },
      orgId: id,
      resourceType: "org",
      resourceId: id,
    });
  }

  const { data: org, error } = await admin
    .from("orgs")
    .select("id, slug, name, created_at, updated_at")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  if (!org) throw new ServiceException({ code: "not_found", message: "Organization not found" });
  return { ...org, role: mem?.role ?? "viewer" };
}

export async function handleListWorkspaces(url: URL, caller: Caller) {
  const userId = requireUser(caller);
  const { limit, cursor } = parsePagination(url, { limit: 25, max: 100 });

  let mq = admin
    .from("workspace_members")
    .select("workspace_id, role, status")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("workspace_id", { ascending: true })
    .limit(limit + 1);
  if (cursor?.k === "workspace_id" && typeof cursor.v === "string") {
    mq = mq.gt("workspace_id", cursor.v);
  }
  const { data: mems, error: mErr } = await mq;
  if (mErr) throw new ServiceException({ code: "internal", message: mErr.message });

  const rows = mems ?? [];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const wsIds = page.map((m: any) => m.workspace_id);
  if (wsIds.length === 0) {
    return { items: [], meta: { limit, next_cursor: null, has_more: false } };
  }

  const { data: workspaces, error: wErr } = await admin
    .from("workspaces")
    .select("id, name, owner_id, created_at")
    .in("id", wsIds);
  if (wErr) throw new ServiceException({ code: "internal", message: wErr.message });

  const byId = new Map((workspaces ?? []).map((w: any) => [w.id, w]));
  const items = page
    .map((m: any) => {
      const w = byId.get(m.workspace_id);
      return w ? { ...w, role: m.role } : null;
    })
    .filter(Boolean);

  const last = page.at(-1) as { workspace_id?: string } | undefined;
  const nextCursor =
    hasMore && last?.workspace_id
      ? encodeCursor({ k: "workspace_id", v: last.workspace_id })
      : null;

  return { items, meta: { limit, next_cursor: nextCursor, has_more: hasMore } };
}

export async function handleGetWorkspace(id: string, caller: Caller) {
  const userId = requireUser(caller);
  if (!UUID_RE.test(id)) {
    throw new ServiceException({ code: "bad_request", message: "workspace id must be a UUID" });
  }
  const { data: mem } = await admin
    .from("workspace_members")
    .select("role, status")
    .eq("workspace_id", id)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  // Membership OR authz permission (workspaces.view.all).
  if (!mem) {
    const allowed = await canPerform(caller, {
      permission: "workspaces.view.all",
      resource: { workspace_id: id },
      resourceType: "workspace",
      resourceId: id,
    });
    if (!allowed) {
      throw new ServiceException({ code: "not_found", message: "Workspace not found" });
    }
  }

  const { data: ws, error } = await admin
    .from("workspaces")
    .select("id, name, owner_id, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  if (!ws) throw new ServiceException({ code: "not_found", message: "Workspace not found" });
  return { ...ws, role: mem?.role ?? "viewer" };
}

export function matchOrgPath(path: string): string | null {
  const m = path.match(/^\/v1\/orgs\/([^/]+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}
export function matchWorkspacePath(path: string): string | null {
  const m = path.match(/^\/v1\/workspaces\/([^/]+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}
