// Volume 4 | Authorization helpers
// Client-side gate that mirrors the server permission matrix
// (docs/engineering/volume-4/01-permission-matrix.md).
// Server enforcement stays authoritative (RLS + SECURITY DEFINER functions).

import { supabase } from "@/integrations/supabase/client";

export type GlobalRole = "admin" | "moderator" | "user";
export type OrgRole = "owner" | "editor" | "viewer";

export type ResourceType =
  | "tool" | "category" | "collection" | "page" | "page_block" | "media_asset"
  | "blog_post" | "user" | "org" | "org_membership" | "api_key"
  | "workflow_definition" | "workflow_instance" | "ai_run" | "ai_prompt"
  | "billing_subscription" | "credits_ledger" | "notification_template"
  | "notification_dispatch" | "feature_flag" | "audit_log";

export type Action =
  | "view" | "create" | "edit" | "publish" | "archive" | "delete"
  | "export" | "impersonate";

export interface Actor {
  user_id: string | null;
  global_roles: GlobalRole[];
  org_memberships: { org_id: string; role: OrgRole }[];
}

export interface ResourceRef {
  type: ResourceType;
  id?: string;
  org_id?: string | null;
  owner_id?: string | null;
}

export class PermissionError extends Error {
  constructor(action: Action, resource: ResourceType) {
    super(`Permission denied: ${action} on ${resource}`);
    this.name = "PermissionError";
  }
}

let cachedActor: Actor | null = null;
let cachedFor: string | null = null;

export async function loadActor(): Promise<Actor> {
  const { data: userRes } = await supabase.auth.getUser();
  const user = userRes.user;
  if (!user) {
    cachedActor = { user_id: null, global_roles: [], org_memberships: [] };
    cachedFor = null;
    return cachedActor;
  }
  if (cachedActor && cachedFor === user.id) return cachedActor;

  const [{ data: roles }, { data: memberships }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", user.id),
    supabase
      .from("org_memberships")
      .select("org_id, role, accepted_at")
      .eq("user_id", user.id),
  ]);

  cachedActor = {
    user_id: user.id,
    global_roles: (roles ?? []).map((r) => r.role as GlobalRole),
    org_memberships: (memberships ?? [])
      .filter((m) => m.accepted_at)
      .map((m) => ({ org_id: m.org_id as string, role: m.role as OrgRole })),
  };
  cachedFor = user.id;
  return cachedActor;
}

export function clearActorCache() {
  cachedActor = null;
  cachedFor = null;
}

supabase.auth.onAuthStateChange(() => clearActorCache());

function hasGlobal(actor: Actor, role: GlobalRole) {
  return actor.global_roles.includes(role);
}
function orgRole(actor: Actor, org_id?: string | null): OrgRole | null {
  if (!org_id) return null;
  return actor.org_memberships.find((m) => m.org_id === org_id)?.role ?? null;
}

// Permission matrix (mirror of docs/engineering/volume-4/01-permission-matrix.md).
// Returning true short-circuits; falling through denies.
export function can(actor: Actor, action: Action, res: ResourceRef): boolean {
  if (!actor.user_id && action !== "view") return false;
  if (hasGlobal(actor, "admin")) {
    // Admin bypass, EXCEPT: cannot skip moderation flow (enforced server-side).
    if (res.type === "ai_run" && action === "publish") return false;
    return true;
  }
  const isOwner = res.owner_id && res.owner_id === actor.user_id;
  const oRole = orgRole(actor, res.org_id);
  const isModerator = hasGlobal(actor, "moderator");

  switch (res.type) {
    case "tool":
      if (action === "view") return true;
      if (action === "create" || action === "edit") return oRole === "owner" || oRole === "editor";
      if (action === "publish") return isModerator || oRole === "owner";
      if (action === "archive") return oRole === "owner";
      if (action === "export") return oRole === "owner";
      return false;
    case "page":
    case "blog_post":
    case "collection":
      if (action === "view") return true;
      if (action === "create" || action === "edit") return oRole === "owner" || oRole === "editor";
      if (action === "publish") return isModerator || oRole === "owner";
      if (action === "archive" || action === "export") return oRole === "owner";
      return false;
    case "category":
      if (action === "view") return true;
      if (action === "edit" || action === "publish") return isModerator;
      return false;
    case "media_asset":
      if (action === "view") return isOwner || !!oRole;
      if (action === "create") return !!actor.user_id;
      if (action === "edit" || action === "delete") return isOwner;
      if (action === "archive" || action === "export") return oRole === "owner";
      return false;
    case "user":
      if (action === "view") return res.id === actor.user_id;
      if (action === "edit") return res.id === actor.user_id;
      return false;
    case "org":
      if (action === "view") return !!oRole;
      if (action === "create") return !!actor.user_id;
      if (action === "edit" || action === "archive" || action === "export") return oRole === "owner";
      return false;
    case "org_membership":
      if (action === "view") return !!oRole;
      return oRole === "owner";
    case "api_key":
      if (action === "view" || action === "delete") return isOwner;
      if (action === "create") return oRole === "owner" || oRole === "editor";
      return false;
    case "workflow_definition":
      if (action === "view") return isModerator || oRole === "owner";
      if (action === "create" || action === "edit" || action === "archive") return oRole === "owner";
      return false;
    case "workflow_instance":
      if (action === "view") return true; // filtered at RLS
      if (action === "publish") return isModerator || oRole === "owner";
      if (action === "archive") return oRole === "owner";
      return false;
    case "ai_run":
      if (action === "view") return isOwner || oRole === "owner";
      if (action === "create") return !!actor.user_id;
      if (action === "export") return oRole === "owner";
      return false;
    case "ai_prompt":
      return isModerator; // admin covered above
    case "billing_subscription":
      if (action === "view" || action === "edit" || action === "export") return oRole === "owner";
      return false;
    case "credits_ledger":
      if (action === "view" || action === "export") return oRole === "owner";
      return false;
    case "notification_template":
      return isModerator;
    case "notification_dispatch":
      if (action === "view" || action === "export") return oRole === "owner";
      return false;
    case "feature_flag":
      return false; // admin only
    case "audit_log":
      if (action === "view" || action === "export") return oRole === "owner";
      return false;
    case "page_block":
      return can(actor, action, { ...res, type: "page" });
  }
  return false;
}

export async function requireCan(action: Action, res: ResourceRef): Promise<void> {
  const actor = await loadActor();
  if (!can(actor, action, res)) throw new PermissionError(action, res.type);
}
