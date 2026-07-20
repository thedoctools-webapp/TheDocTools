// Wave BN | SIEM streaming endpoint (pull-model).
// Bearer-token auth via public.siem_tokens (SHA-256 hashed).
// Returns NDJSON of audit_logs after ?since=<iso>, paginated by cursor.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { serviceClient } from "../_shared/authz.ts";

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) {
    return new Response("unauthorized", { status: 401, headers: corsHeaders });
  }

  const svc = serviceClient();
  const hash = await sha256Hex(token);
  const { data: t } = await svc.from("siem_tokens")
    .select("id, revoked_at")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!t || t.revoked_at) {
    return new Response("unauthorized", { status: 401, headers: corsHeaders });
  }
  await svc.from("siem_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", t.id);

  const url = new URL(req.url);
  const since = url.searchParams.get("since") ?? new Date(Date.now() - 3600_000).toISOString();
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "1000", 10), 5000);

  const { data: rows, error } = await svc.from("audit_logs")
    .select("id, created_at, actor_id, action, entity_type, entity_id, diff")
    .gt("created_at", since)
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const list = rows ?? [];
  const body = list.map((r) => JSON.stringify(r)).join("\n");
  const nextCursor = list.length > 0 ? list[list.length - 1].created_at : since;

  return new Response(body, {
    headers: {
      ...corsHeaders,
      "Content-Type": "application/x-ndjson",
      "X-Next-Cursor": nextCursor,
      "X-Row-Count": String(list.length),
    },
  });
});
