// SCIM 2.0 provisioning endpoint | RFC 7644.
// External IdPs (Okta, Azure AD / Entra ID, OneLogin) call:
//   GET    /scim/v2/Users
//   GET    /scim/v2/Users/{id}
//   POST   /scim/v2/Users
//   PATCH  /scim/v2/Users/{id}
//   DELETE /scim/v2/Users/{id}
//   GET    /scim/v2/ServiceProviderConfig
//
// Auth: `Authorization: Bearer <scim_token>` (hashed lookup in scim_tokens).
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function scim(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/scim+json" },
  });
}

function scimError(status: number, detail: string, scimType?: string) {
  return scim({
    schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
    status: String(status),
    detail,
    ...(scimType && { scimType }),
  }, status);
}

function toScimUser(row: Record<string, any>) {
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: row.id,
    externalId: row.external_id,
    userName: row.user_name,
    active: row.active,
    emails: row.raw?.emails ?? [{ value: row.user_name, primary: true }],
    name: row.raw?.name,
    meta: {
      resourceType: "User",
      created: row.created_at,
      lastModified: row.updated_at,
      location: `/scim/v2/Users/${row.id}`,
    },
  };
}

async function requireToken(req: Request) {
  const h = req.headers.get("authorization") ?? "";
  if (!h.toLowerCase().startsWith("bearer ")) return null;
  const token = h.slice(7).trim();
  const hash = await sha256Hex(token);
  const { data } = await admin
    .from("scim_tokens")
    .select("id, revoked_at")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!data || data.revoked_at) return null;
  await admin.from("scim_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return data.id;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  // Strip Supabase edge function prefix. Accept both /scim and /scim/v2/...
  const path = url.pathname.replace(/^\/functions\/v1\/scim/, "").replace(/^\/scim/, "") || "/";

  if (path === "/v2/ServiceProviderConfig") {
    return scim({
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig"],
      patch: { supported: true },
      bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 },
      filter: { supported: true, maxResults: 200 },
      changePassword: { supported: false },
      sort: { supported: false },
      etag: { supported: false },
      authenticationSchemes: [{
        type: "oauthbearertoken",
        name: "OAuth Bearer Token",
        description: "Provisioning tokens managed at /admin/scim.",
      }],
    });
  }

  const tokenId = await requireToken(req);
  if (!tokenId) return scimError(401, "Invalid or missing SCIM bearer token");

  // GET /Users?filter=userName eq "..."
  if (req.method === "GET" && path === "/v2/Users") {
    const filter = url.searchParams.get("filter") ?? "";
    let q = admin.from("scim_users").select("*").order("created_at", { ascending: false }).limit(200);
    const m = filter.match(/userName\s+eq\s+"([^"]+)"/i);
    if (m) q = q.eq("user_name", m[1]);
    const { data, error } = await q;
    if (error) return scimError(500, error.message);
    return scim({
      schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
      totalResults: data?.length ?? 0,
      startIndex: 1,
      itemsPerPage: data?.length ?? 0,
      Resources: (data ?? []).map(toScimUser),
    });
  }

  const userMatch = path.match(/^\/v2\/Users\/([^/]+)$/);
  if (userMatch) {
    const id = userMatch[1];

    if (req.method === "GET") {
      const { data, error } = await admin.from("scim_users").select("*").eq("id", id).maybeSingle();
      if (error) return scimError(500, error.message);
      if (!data) return scimError(404, "Not found");
      return scim(toScimUser(data));
    }

    if (req.method === "PATCH") {
      const body = await req.json().catch(() => ({}));
      const ops = Array.isArray(body?.Operations) ? body.Operations : [];
      const patch: Record<string, any> = {};
      for (const op of ops) {
        if (op.op?.toLowerCase() !== "replace") continue;
        if (op.path === "active") patch.active = !!op.value;
        else if (op.value?.active !== undefined) patch.active = !!op.value.active;
      }
      const { data, error } = await admin.from("scim_users")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", id).select().maybeSingle();
      if (error) return scimError(500, error.message);
      if (!data) return scimError(404, "Not found");
      return scim(toScimUser(data));
    }

    if (req.method === "DELETE") {
      const { error } = await admin.from("scim_users")
        .update({ active: false, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) return scimError(500, error.message);
      return new Response(null, { status: 204, headers: corsHeaders });
    }
  }

  if (req.method === "POST" && path === "/v2/Users") {
    const body = await req.json().catch(() => ({}));
    if (!body?.userName) return scimError(400, "userName required", "invalidValue");
    const email = body?.emails?.[0]?.value ?? body.userName;

    // Look up or create auth user; safe to no-op if already exists.
    const { data: existing } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    let authUser = existing?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (!authUser) {
      const created = await admin.auth.admin.createUser({
        email, email_confirm: true, user_metadata: { provisioned_by: "scim" },
      });
      if (created.error) return scimError(400, created.error.message);
      authUser = created.data.user!;
    }

    const { data, error } = await admin.from("scim_users").upsert({
      user_id: authUser.id,
      external_id: body.externalId ?? null,
      user_name: body.userName,
      active: body.active ?? true,
      raw: body,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_name" }).select().maybeSingle();
    if (error) return scimError(500, error.message);
    return scim(toScimUser(data!), 201);
  }

  return scimError(404, `SCIM endpoint not found: ${req.method} ${path}`);
});
