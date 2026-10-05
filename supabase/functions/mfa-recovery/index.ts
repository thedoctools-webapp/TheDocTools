// Account recovery for people who lost their authenticator app.
// A valid one-time recovery code removes the enrolled second factors so the
// owner can enrol a fresh authenticator. Every use is written to the audit log.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) {
      return Response.json({ error: "Sign in first" }, { status: 401, headers: corsHeaders });
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await userClient.auth.getUser();
    const user = userData?.user;
    if (!user) {
      return Response.json({ error: "Sign in first" }, { status: 401, headers: corsHeaders });
    }

    const body = await req.json().catch(() => ({}));
    const code = String(body?.code ?? "").trim().toUpperCase();
    if (code.length < 8) {
      return Response.json({ error: "Enter a recovery code" }, { status: 400, headers: corsHeaders });
    }

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // At most 5 wrong recovery codes per account per hour.
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count: recentFails } = await admin
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("actor_id", user.id)
      .eq("action", "auth.recovery_code.rejected")
      .gte("created_at", since);
    if ((recentFails ?? 0) >= 5) {
      await admin.from("audit_logs").insert({
        actor_id: user.id,
        action: "auth.recovery_code.rate_limited",
        entity_type: "user",
        entity_id: user.id,
      });
      return Response.json(
        { error: "Too many wrong codes. Try again in an hour." },
        { status: 429, headers: corsHeaders },
      );
    }

    const hash = await sha256Hex(code);

    const { data: match } = await admin
      .from("mfa_recovery_codes")
      .select("id")
      .eq("user_id", user.id)
      .eq("code_hash", hash)
      .is("used_at", null)
      .maybeSingle();

    if (!match) {
      await admin.from("audit_logs").insert({
        actor_id: user.id,
        action: "auth.recovery_code.rejected",
        entity_type: "user",
        entity_id: user.id,
      });
      return Response.json(
        { error: "That recovery code is not valid or has already been used." },
        { status: 400, headers: corsHeaders },
      );
    }

    await admin
      .from("mfa_recovery_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("id", match.id);

    // Remove the enrolled factors so a new authenticator can be set up.
    const { data: factors } = await admin.auth.admin.mfa.listFactors({ userId: user.id });
    let removed = 0;
    for (const factor of factors?.factors ?? []) {
      const { error } = await admin.auth.admin.mfa.deleteFactor({
        id: factor.id,
        userId: user.id,
      });
      if (!error) removed += 1;
    }

    await admin.from("audit_logs").insert({
      actor_id: user.id,
      action: "auth.recovery_code.used",
      entity_type: "user",
      entity_id: user.id,
      diff: { factors_removed: removed },
    });

    const { count } = await admin
      .from("mfa_recovery_codes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("used_at", null);

    return Response.json(
      { ok: true, factorsRemoved: removed, codesRemaining: count ?? 0 },
      { headers: corsHeaders },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Recovery failed" },
      { status: 500, headers: corsHeaders },
    );
  }
});
