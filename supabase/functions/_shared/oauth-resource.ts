// Wave AX+: shared OAuth resource-server token verification with DPoP enforcement.
// Use in any edge function that acts as a protected resource for OAuth clients.
import { verifyDpop } from "./dpop.ts";

async function sha256Hex(input: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface ResourceTokenContext {
  app_id: string;
  user_id: string;
  scopes: string[];
  dpop_bound: boolean;
}

export interface ResourceAuthResult {
  ok: boolean;
  status?: number;
  error?: string;
  wwwAuthenticate?: string;
  context?: ResourceTokenContext;
}

export async function authenticateResourceRequest(opts: {
  req: Request;
  admin: any;
  requiredScopes?: string[];
}): Promise<ResourceAuthResult> {
  const { req, admin, requiredScopes = [] } = opts;
  const auth = req.headers.get("Authorization") ?? "";
  const lower = auth.toLowerCase();
  const scheme = lower.startsWith("dpop ") ? "DPoP"
    : lower.startsWith("bearer ") ? "Bearer" : null;
  if (!scheme) {
    return {
      ok: false,
      status: 401,
      error: "missing_token",
      wwwAuthenticate: `Bearer error="invalid_token", error_description="missing token"`,
    };
  }
  const token = auth.slice(scheme.length + 1).trim();
  const hash = await sha256Hex(token);

  const { data: row } = await admin.from("oauth_access_tokens")
    .select("app_id, user_id, scopes, expires_at, revoked_at, dpop_jkt")
    .eq("token_hash", hash).maybeSingle();
  if (!row) return fail("token not found");
  if (row.revoked_at) return fail("token revoked");
  if (new Date(row.expires_at).getTime() < Date.now()) return fail("token expired");

  if (row.dpop_jkt) {
    if (scheme !== "DPoP") return fail("DPoP required", "DPoP");
    const dpop = await verifyDpop({
      header: req.headers.get("DPoP"),
      httpMethod: req.method,
      httpUrl: req.url,
      admin,
    });
    if (!dpop.ok) return fail(`DPoP invalid: ${dpop.error}`, "DPoP");
    if (dpop.jkt !== row.dpop_jkt) return fail("DPoP jkt mismatch", "DPoP");
  }

  const scopes: string[] = row.scopes ?? [];
  for (const s of requiredScopes) {
    if (!scopes.includes(s)) {
      return {
        ok: false,
        status: 403,
        error: "insufficient_scope",
        wwwAuthenticate: `Bearer error="insufficient_scope", scope="${requiredScopes.join(" ")}"`,
      };
    }
  }

  return {
    ok: true,
    context: {
      app_id: row.app_id,
      user_id: row.user_id,
      scopes,
      dpop_bound: !!row.dpop_jkt,
    },
  };

  function fail(desc: string, wanted: "Bearer" | "DPoP" = "Bearer"): ResourceAuthResult {
    return {
      ok: false,
      status: 401,
      error: desc,
      wwwAuthenticate: `${wanted} error="invalid_token", error_description="${desc}"`,
    };
  }
}
