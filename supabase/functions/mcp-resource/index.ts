// Wave AX+: Model Context Protocol resource server.
// OAuth-protected endpoint that external AI clients (Claude, ChatGPT, etc.) can call.
// Enforces DPoP when the presented access token is sender-constrained.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateResourceRequest } from "../_shared/oauth-resource.ts";
import { logOAuthEvent, reqMeta } from "../_shared/oauth-audit.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...extra },
  });
}

// Minimal MCP tool registry. Tools requiring user data check row.user_id RLS-style.
const TOOLS = [
  {
    name: "list_my_tools",
    description: "List favorite tools for the authenticated user.",
    input_schema: { type: "object", properties: {} },
    required_scope: "tools:read",
  },
  {
    name: "list_my_executions",
    description: "List recent tool executions for the authenticated user.",
    input_schema: {
      type: "object",
      properties: { limit: { type: "number", default: 20, maximum: 100 } },
    },
    required_scope: "executions:read",
  },
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const auth = await authenticateResourceRequest({ req, admin });
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "WWW-Authenticate": auth.wwwAuthenticate!,
      },
    });
  }
  const ctx = auth.context!;
  const meta = reqMeta(req);

  let body: any = {};
  if (req.method === "POST") {
    try { body = await req.json(); } catch { /* ignore */ }
  }
  const url = new URL(req.url);
  const action = body.method ?? url.searchParams.get("method") ?? "tools/list";

  await logOAuthEvent(admin, {
    actor_id: ctx.user_id, action: `mcp.${action}`, entity_type: "oauth_app",
    entity_id: ctx.app_id, diff: { scopes: ctx.scopes, dpop: ctx.dpop_bound },
    ip: meta.ip, ua: meta.ua,
  });

  if (action === "tools/list") {
    return json({ tools: TOOLS.map(({ required_scope: _s, ...t }) => t) });
  }

  if (action === "tools/call") {
    const name = body.params?.name;
    const tool = TOOLS.find((t) => t.name === name);
    if (!tool) return json({ error: "unknown_tool", name }, 404);
    if (!ctx.scopes.includes(tool.required_scope)) {
      return new Response(JSON.stringify({ error: "insufficient_scope", need: tool.required_scope }), {
        status: 403,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "WWW-Authenticate": `Bearer error="insufficient_scope", scope="${tool.required_scope}"`,
        },
      });
    }

    if (name === "list_my_tools") {
      const { data } = await admin.from("favorites")
        .select("tool_id").eq("user_id", ctx.user_id).limit(50);
      return json({ content: [{ type: "json", data: data ?? [] }] });
    }
    if (name === "list_my_executions") {
      const limit = Math.min(Number(body.params?.arguments?.limit ?? 20), 100);
      const { data } = await admin.from("tool_executions")
        .select("id, tool_id, status, started_at, finished_at")
        .eq("user_id", ctx.user_id)
        .order("started_at", { ascending: false })
        .limit(limit);
      return json({ content: [{ type: "json", data: data ?? [] }] });
    }
  }

  return json({ error: "unknown_method", method: action }, 400);
});
