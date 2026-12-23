// Tool Lifecycle Management Edge Function
// Handles state transitions for tools with validation, audit, and event emission
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { hasVerifiedAdminSession } from "../_shared/security-boundaries.ts";

const VALID_STATES = [
  "draft",
  "internal",
  "beta",
  "public",
  "deprecated",
  "archived",
] as const;
type LifecycleState = (typeof VALID_STATES)[number];

// State machine: from -> allowed next states
const TRANSITIONS: Record<LifecycleState, LifecycleState[]> = {
  draft: ["internal", "archived"],
  internal: ["beta", "draft", "archived"],
  beta: ["public", "internal", "deprecated", "archived"],
  public: ["deprecated", "beta"],
  deprecated: ["archived", "public"],
  archived: ["draft"],
};

interface TransitionRequest {
  tool_id: string;
  to_state: LifecycleState;
  reason?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Missing authorization" }, 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return json({ error: "Unauthorized" }, 401);
    }
    const userId = userData.user.id;

    const admin = createClient(supabaseUrl, serviceKey);

    // Authz check: require tools.lifecycle.manage or admin role
    const { data: hasRole } = await admin.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    const { data: hasMod } = await admin.rpc("has_role", {
      _user_id: userId,
      _role: "moderator",
    });
    if (!hasVerifiedAdminSession(Boolean(hasRole || hasMod), authHeader)) {
      return json({ error: "Forbidden" }, 403);
    }

    if (req.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const body = (await req.json()) as TransitionRequest;
    if (!body?.tool_id || !body?.to_state) {
      return json({ error: "tool_id and to_state required" }, 400);
    }
    if (!VALID_STATES.includes(body.to_state)) {
      return json({ error: `Invalid state: ${body.to_state}` }, 400);
    }

    // Fetch current tool
    const { data: tool, error: toolErr } = await admin
      .from("tools")
      .select("id, slug, lifecycle_state, visibility, title")
      .eq("id", body.tool_id)
      .maybeSingle();

    if (toolErr || !tool) {
      return json({ error: "Tool not found" }, 404);
    }

    const from = (tool.lifecycle_state ?? "draft") as LifecycleState;
    const to = body.to_state;

    if (from === to) {
      return json({ error: `Tool already in ${to}` }, 409);
    }

    const allowed = TRANSITIONS[from] ?? [];
    if (!allowed.includes(to)) {
      return json(
        {
          error: `Invalid transition: ${from} -> ${to}`,
          allowed_next: allowed,
        },
        422,
      );
    }

    // Publish gating: cannot go public unless required fields present
    if (to === "public") {
      const { data: full } = await admin
        .from("tools")
        .select(
          "title, description, category_id, icon_name, hero_image_url",
        )
        .eq("id", body.tool_id)
        .maybeSingle();
      const missing: string[] = [];
      if (!full?.title) missing.push("title");
      if (!full?.description) missing.push("description");
      if (!full?.category_id) missing.push("category_id");
      if (missing.length > 0) {
        return json(
          { error: "Missing required fields to publish", missing },
          422,
        );
      }
    }

    // Update tool
    const patch: Record<string, unknown> = { lifecycle_state: to };
    if (to === "public") patch.visibility = "public";
    if (to === "internal") patch.visibility = "internal";
    if (to === "archived") patch.visibility = "hidden";

    const { error: updErr } = await admin
      .from("tools")
      .update(patch)
      .eq("id", body.tool_id);

    if (updErr) {
      return json({ error: updErr.message }, 500);
    }

    // Log lifecycle event (trigger also fires, but record explicit reason)
    await admin.from("tool_lifecycle_events").insert({
      tool_id: body.tool_id,
      from_state: from,
      to_state: to,
      actor_id: userId,
      reason: body.reason ?? null,
      metadata: { source: "tool-lifecycle-fn" },
    });

    return json({
      ok: true,
      tool_id: body.tool_id,
      from_state: from,
      to_state: to,
    });
  } catch (e) {
    console.error("tool-lifecycle error", e);
    return json({ error: (e as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
