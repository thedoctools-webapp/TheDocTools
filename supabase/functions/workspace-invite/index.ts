// Creates a workspace invite: generates a token, inserts a pending workspace_members row,
// and sends an invitation email via the send-email function.
// Phase 3: Zod-validated body, RFC 7807 problem responses, idempotency via X-Idempotency-Key.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";
import { corsHeaders } from "../_shared/cors.ts";
import { problemResponse } from "../_shared/problem.ts";
import { withIdempotency } from "../_shared/idempotency.ts";
import { pendingInviteProblem } from "../_shared/security-boundaries.ts";

const BodySchema = z.object({
  workspace_id: z.string().uuid(),
  email: z.string().trim().toLowerCase().email().max(255),
  role: z.enum(["admin", "member"]).default("member"),
});
const APP_ORIGIN = "https://thedoctools.lovable.app";
// Each invitation sends an email in the app's name, so a workspace can only hold this many unanswered ones.
const MAX_PENDING_INVITES = 20;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) {
      return problemResponse({ code: "unauthorized", detail: "Missing Authorization header" }, corsHeaders);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const asUser = createClient(supabaseUrl, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userRes, error: userErr } = await asUser.auth.getUser();
    if (userErr || !userRes.user) {
      return problemResponse({ code: "unauthorized", detail: "Invalid session" }, corsHeaders);
    }
    const inviter = userRes.user;

    const raw = await req.json().catch(() => null);
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return problemResponse(
        {
          code: "bad_request",
          detail: "Invalid request body",
          extensions: { errors: parsed.error.flatten().fieldErrors },
        },
        corsHeaders,
      );
    }
    const body = parsed.data;

    const admin = createClient(supabaseUrl, service);

    const { data: membership } = await admin
      .from("workspace_members")
      .select("role, status")
      .eq("workspace_id", body.workspace_id)
      .eq("user_id", inviter.id)
      .eq("status", "active")
      .maybeSingle();
    if (!membership || !["owner", "admin"].includes(membership.role)) {
      return problemResponse(
        { code: "forbidden", detail: "Only workspace owners or admins may invite" },
        corsHeaders,
      );
    }

    // One unanswered invitation per address, and a ceiling per workspace.
    const { data: pending, error: pendingErr } = await admin
      .from("workspace_members")
      .select("invited_email")
      .eq("workspace_id", body.workspace_id)
      .eq("status", "pending")
      .limit(MAX_PENDING_INVITES + 1);
    if (pendingErr) {
      return problemResponse({ code: "internal", detail: "Could not check existing invitations" }, corsHeaders);
    }
    const problem = pendingInviteProblem((pending ?? []).map((r) => r.invited_email), body.email, MAX_PENDING_INVITES);
    if (problem) {
      return problemResponse(
        {
          code: "conflict",
          detail: problem === "already_invited"
            ? "This address already has an unanswered invitation"
            : "Too many unanswered invitations; wait for replies or withdraw some",
        },
        corsHeaders,
      );
    }

    const result = await withIdempotency({
      req,
      scope: `workspace-invite:${body.workspace_id}`,
      userId: inviter.id,
      body,
      handler: async () => {
        const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

        const { data: inserted, error: insErr } = await admin
          .from("workspace_members")
          .insert({
            workspace_id: body.workspace_id,
            invited_email: body.email,
            role: body.role,
            status: "pending",
            invite_token: token,
            invite_expires_at: expiresAt,
            invited_by: inviter.id,
          })
          .select("id")
          .single();
        if (insErr) {
          return { status: 400, response: { error: "bad_request", detail: insErr.message } };
        }

        const acceptUrl = `${APP_ORIGIN}/invite/${token}`;

        try {
          const { error: emailError } = await admin.functions.invoke("send-email", {
            body: {
              to: body.email,
              requested_by: inviter.id,
              subject: "You've been invited to a DocTools workspace",
              html: `<p>You've been invited to join a workspace on DocTools.</p>
                     <p><a href="${acceptUrl}">Accept invitation</a></p>
                     <p>This link expires in 7 days.</p>`,
            },
          });
          if (emailError) console.error("send-email failed", emailError.message);
        } catch (e) {
          console.error("send-email failed", e instanceof Error ? e.message : "unknown error");
        }

        return { status: 200, response: { ok: true, id: inserted.id, accept_url: acceptUrl } };
      },
    });

    const resp = result.response as Record<string, unknown> | null;
    if (result.status >= 400 && resp && typeof resp === "object" && "error" in resp) {
      const detail = typeof resp.detail === "string" ? resp.detail : undefined;
      return problemResponse({ code: "bad_request", detail }, corsHeaders);
    }
    return new Response(JSON.stringify({ ...resp, replayed: result.replayed }), {
      status: result.status,
      headers: jsonHeaders,
    });
  } catch (e) {
    return problemResponse(
      { code: "internal", detail: (e as Error).message ?? "Internal error" },
      corsHeaders,
    );
  }
});
