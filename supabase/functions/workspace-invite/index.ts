// Creates a workspace invite: generates a token, inserts a pending workspace_members row,
// and sends an invitation email via the send-email function.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";

interface Body {
  workspace_id: string;
  email: string;
  role?: "admin" | "member";
  accept_url_base?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) return json({ error: "unauthorized" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const asUser = createClient(supabaseUrl, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userRes, error: userErr } = await asUser.auth.getUser();
    if (userErr || !userRes.user) return json({ error: "unauthorized" }, 401);
    const inviter = userRes.user;

    const body = (await req.json()) as Body;
    if (!body?.workspace_id || !body?.email) return json({ error: "workspace_id and email required" }, 400);
    const email = body.email.trim().toLowerCase();
    const role = body.role === "admin" ? "admin" : "member";

    const admin = createClient(supabaseUrl, service);

    // Verify inviter is owner/admin of workspace
    const { data: membership } = await admin
      .from("workspace_members")
      .select("role, status")
      .eq("workspace_id", body.workspace_id)
      .eq("user_id", inviter.id)
      .eq("status", "active")
      .maybeSingle();
    if (!membership || !["owner", "admin"].includes(membership.role)) {
      return json({ error: "forbidden" }, 403);
    }

    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: inserted, error: insErr } = await admin
      .from("workspace_members")
      .insert({
        workspace_id: body.workspace_id,
        invited_email: email,
        role,
        status: "pending",
        invite_token: token,
        invite_expires_at: expiresAt,
        invited_by: inviter.id,
      })
      .select("id")
      .single();
    if (insErr) return json({ error: insErr.message }, 400);

    const origin = body.accept_url_base ?? req.headers.get("origin") ?? "";
    const acceptUrl = `${origin}/invite/${token}`;

    // Fire and forget email
    try {
      await admin.functions.invoke("send-email", {
        body: {
          to: email,
          subject: "You've been invited to a DocTools workspace",
          html: `<p>You've been invited to join a workspace on DocTools.</p>
                 <p><a href="${acceptUrl}">Accept invitation</a></p>
                 <p>This link expires in 7 days.</p>`,
        },
      });
    } catch (e) {
      console.error("send-email failed", e);
    }

    return json({ ok: true, id: inserted.id, accept_url: acceptUrl });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
