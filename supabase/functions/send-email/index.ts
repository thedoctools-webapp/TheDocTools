// Resend email endpoint. User calls require administrative permission and may
// send only active stored templates. Trusted server calls support workspace invites.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit } from "../_shared/rate-limit.ts";
import { problemResponse } from "../_shared/problem.ts";
import { withIdempotency } from "../_shared/idempotency.ts";
import { tokenAssuranceLevel } from "../_shared/security-boundaries.ts";

const emailAddr = z.string().trim().email().max(255);
const TemplateBodySchema = z.object({
  to: z.union([emailAddr, z.array(emailAddr).min(1).max(50)]),
  template: z.string().trim().min(1).max(120),
  variables: z.record(z.string(), z.string().max(4000)).optional(),
  from: z.string().trim().min(3).max(200).optional(),
  reply_to: emailAddr.optional(),
});
const InternalBodySchema = z.object({
  to: emailAddr,
  subject: z.string().trim().min(1).max(255),
  html: z.string().min(1).max(40_000),
  text: z.string().max(10_000).optional(),
  requested_by: z.string().uuid(),
  from: z.string().trim().min(3).max(200).optional(),
  reply_to: emailAddr.optional(),
});
const BodySchema = z.union([TemplateBodySchema, InternalBodySchema]);

function render(tpl: string, vars: Record<string, string> = {}) {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}

function requiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) {
      return problemResponse({ code: "unauthorized", detail: "Missing Authorization header" }, corsHeaders);
    }

    const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
    const isTrustedInternal = auth === `Bearer ${serviceRoleKey}`;
    const supabaseUrl = requiredEnv("SUPABASE_URL");
    const admin = createClient(supabaseUrl, serviceRoleKey);
    let authenticatedUserId: string | null = null;

    if (!isTrustedInternal) {
      if (!auth.startsWith("Bearer ")) {
        return problemResponse({ code: "unauthorized", detail: "Invalid session" }, corsHeaders);
      }
      const userClient = createClient(
        supabaseUrl,
        requiredEnv("SUPABASE_ANON_KEY"),
        { global: { headers: { Authorization: auth } } },
      );
      const { data: userData, error: userError } = await userClient.auth.getUser(auth.slice(7));
      const subject = userData.user?.id;
      if (userError || !subject) {
        return problemResponse({ code: "unauthorized", detail: "Invalid session" }, corsHeaders);
      }
      const hasPermission = admin.rpc.bind(admin) as unknown as (
        functionName: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: boolean | null; error: { message: string } | null }>;
      const { data: canSend, error: permissionError } = await hasPermission("has_permission", {
        _user_id: subject,
        _slug: "admin.access",
      });
      // The permission lookup runs with the service credential, which carries no
      // two-factor level, so the caller's own verified token is checked here.
      if (permissionError || canSend !== true || tokenAssuranceLevel(auth) !== "aal2") {
        return problemResponse({ code: "forbidden", detail: "Administrative access required" }, corsHeaders);
      }
      authenticatedUserId = subject;
    }

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) {
      return problemResponse(
        { code: "internal", detail: "RESEND_API_KEY not configured" },
        corsHeaders,
      );
    }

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
    if (!isTrustedInternal && !("template" in body)) {
      return problemResponse({ code: "forbidden", detail: "Direct email content is internal only" }, corsHeaders);
    }
    if (isTrustedInternal && !("requested_by" in body)) {
      return problemResponse({ code: "bad_request", detail: "Internal sender identity required" }, corsHeaders);
    }
    const actorId = isTrustedInternal && "requested_by" in body ? body.requested_by : authenticatedUserId;
    if (!actorId) {
      return problemResponse({ code: "unauthorized", detail: "Sender identity required" }, corsHeaders);
    }
    if (!(await rateLimit(`send-email:${actorId}`, 30, 60))) {
      return problemResponse({ code: "rate_limited", detail: "Too many requests" }, corsHeaders);
    }

    let templateSlug: string | null = null;
    let subject: string;
    let html: string;
    let text: string | undefined;
    let vars: Record<string, string> = {};
    if ("template" in body) {
      const { data: tpl, error: tplErr } = await admin
        .from("email_templates")
        .select("subject, html_body, text_body, is_active")
        .eq("slug", body.template)
        .maybeSingle();
      if (tplErr || !tpl || !tpl.is_active) {
        return problemResponse(
          { code: "not_found", detail: "Template not found or inactive" },
          corsHeaders,
        );
      }
      templateSlug = body.template;
      vars = body.variables ?? {};
      subject = render(tpl.subject, vars);
      html = render(tpl.html_body, vars);
      text = tpl.text_body ? render(tpl.text_body, vars) : undefined;
    } else {
      templateSlug = "workspace-invite";
      subject = body.subject;
      html = body.html;
      text = body.text;
    }
    const from = body.from ?? "DocTools <no-reply@doctools.app>";
    const toArr = Array.isArray(body.to) ? body.to : [body.to];

    const result = await withIdempotency({
      req,
      scope: `send-email:${actorId}`,
      userId: actorId,
      body,
      handler: async () => {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ from, to: toArr, subject, html, text, reply_to: body.reply_to }),
        });
        const providerBody: unknown = await res.json().catch(() => ({}));
        const providerData = providerBody && typeof providerBody === "object"
          ? providerBody as Record<string, unknown>
          : {};
        const ok = res.ok;
        const messageId = typeof providerData.id === "string" ? providerData.id : null;

        await admin.from("email_logs").insert({
          to_email: toArr.join(","),
          from_email: from,
          template_slug: templateSlug,
          subject,
          status: ok ? "sent" : "failed",
          provider: "resend",
          provider_message_id: messageId,
          error: ok ? null : JSON.stringify(providerBody),
          variables: vars,
          user_id: actorId,
          sent_at: ok ? new Date().toISOString() : null,
        });

        return {
          status: ok ? 200 : 502,
          response: { ok, id: messageId, error: ok ? null : providerBody },
        };
      },
    });

    if (result.status === 502) {
      const responseBody = result.response && typeof result.response === "object"
        ? result.response as Record<string, unknown>
        : {};
      return problemResponse(
        {
          code: "internal",
          title: "email provider failed",
          detail: "Upstream email provider rejected the request",
          extensions: { provider_error: responseBody.error ?? null },
        },
        corsHeaders,
      );
    }
    return new Response(
      JSON.stringify({ ...(result.response as Record<string, unknown>), replayed: result.replayed }),
      { status: result.status, headers: jsonHeaders },
    );
  } catch (e) {
    return problemResponse(
      { code: "internal", detail: (e as Error).message ?? "Internal error" },
      corsHeaders,
    );
  }
});
