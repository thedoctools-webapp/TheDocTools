// Wave 4 | Server-side authorization enforcement for REST v1 handlers.
// Wraps public.authz_has_permission RPC with ServiceException error semantics,
// and appends every deny to authz_decision_log for forensics.

import { admin, ServiceException, log } from "../service.ts";
import type { Caller } from "./caller.ts";

export type EnforceInput = {
  permission: string;
  resource?: Record<string, unknown>;
  context?: Record<string, unknown>;
  orgId?: string | null;
};

/**
 * Returns true/false without throwing. Cheap enough to use in list filters.
 * Errors are logged and treated as deny for security.
 */
export async function canPerform(caller: Caller, input: EnforceInput): Promise<boolean> {
  if (!caller.userId) return false;
  // API keys: enforce scope first (scopes are a coarse pre-filter).
  if (caller.kind === "api_key") {
    const scopes = caller.scopes ?? [];
    if (scopes.length > 0 && !scopes.includes(input.permission) && !scopes.includes("*")) {
      return false;
    }
  }
  const { data, error } = await admin.rpc("authz_has_permission", {
    _user: caller.userId,
    _perm: input.permission,
    _resource: input.resource ?? {},
    _ctx: input.context ?? {},
  });
  if (error) {
    log("error", "authz", "check_failed", { permission: input.permission, message: error.message });
    return false;
  }
  return data === true;
}

/**
 * Throws ServiceException('forbidden') when the caller lacks the permission.
 * Records the decision (permit or deny) into authz_decision_log.
 */
export async function requirePermission(caller: Caller, input: EnforceInput): Promise<void> {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  const allow = await canPerform(caller, input);
  // Best-effort decision log — never fail the request on log write errors.
  admin
    .from("authz_decision_log")
    .insert({
      principal_id: caller.userId,
      org_id: input.orgId ?? null,
      permission: input.permission,
      action: input.permission,
      resource: input.resource ?? {},
      context: input.context ?? {},
      allow,
      reason: allow ? "permit" : "deny_no_matching_role",
      decided_at: new Date().toISOString(),
      source: "rest-v1",
    })
    .then(() => {});
  if (!allow) {
    throw new ServiceException({
      code: "forbidden",
      message: `Missing permission: ${input.permission}`,
    });
  }
}
