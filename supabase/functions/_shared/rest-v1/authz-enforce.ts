// Wave 4 | Server-side authorization enforcement for REST v1 handlers.
// Wraps public.authz_has_permission RPC with ServiceException error semantics,
// and appends every decision to authz_decision_log for forensics.

import { admin, ServiceException, log } from "../service.ts";
import type { Caller } from "./caller.ts";

export type EnforceInput = {
  permission: string;
  resource?: Record<string, unknown>;
  context?: Record<string, unknown>;
  orgId?: string | null;
  resourceType?: string;
  resourceId?: string;
};

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Returns true/false without throwing. Cheap enough to use in list filters.
 * Errors are logged and treated as deny (fail-closed).
 */
export async function canPerform(caller: Caller, input: EnforceInput): Promise<boolean> {
  if (!caller.userId) return false;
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
 * Records the decision (allow or deny) into authz_decision_log.
 */
export async function requirePermission(caller: Caller, input: EnforceInput): Promise<void> {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  const started = Date.now();
  const allow = await canPerform(caller, input);
  const latency = Date.now() - started;
  const decision: "allow" | "deny" = allow ? "allow" : "deny";
  const reason = allow ? "permit" : "deny_no_matching_role";
  const hash = await sha256Hex(
    JSON.stringify({
      u: caller.userId,
      p: input.permission,
      r: input.resource ?? {},
      t: input.orgId ?? null,
      d: decision,
      ts: Date.now(),
    }),
  );

  // Best-effort decision log — never fail the request on log write errors.
  admin
    .from("authz_decision_log")
    .insert({
      action: input.permission,
      actor_id: caller.userId,
      attributes: {
        resource: input.resource ?? {},
        context: input.context ?? {},
        source: "rest-v1",
        caller_kind: caller.kind,
      },
      decision,
      reason,
      resource_type: input.resourceType ?? null,
      resource_id: input.resourceId ?? null,
      tenant_id: input.orgId ?? null,
      matched_policy_ids: [],
      matched_role_ids: [],
      latency_ms: latency,
      hash,
    })
    .then(() => {});

  if (!allow) {
    throw new ServiceException({
      code: "forbidden",
      message: `Missing permission: ${input.permission}`,
    });
  }
}
