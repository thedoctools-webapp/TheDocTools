// Resend email edge function.
// Renders a stored template from public.email_templates, sends via Resend API,
// and logs the result to public.email_logs. Admin-only + rate-limited.
// Phase 3: Zod validation, RFC 7807 problems, X-Idempotency-Key support.
// Secrets: RESEND_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";
import { problemResponse } from "../_shared/problem.ts";
import { withIdempotency } from "../_shared/idempotency.ts";

const emailAddr = z.string().trim().email().max(255);
const BodySchema = z.object({
  to: z.union([emailAddr, z.array(emailAddr).min(1).max(50)]),
  template: z.string().trim().min(1).max(120),
  variables: z.record(z.string(), z.string().max(4000)).optional(),
  from: z.string().trim().min(3).max(200).optional(),
  reply_to: emailAddr.optional(),
});

function render(tpl: string, vars: Record<string, string> = {}) {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  try {
    if (!(await rateLimit(`send-email:${ipFromRequest(req)}`, 30, 60))) {
      return problemResponse({ code: "rate_limited", detail: "Too many requests" }, corsHeaders);
    }

    const auth = req.headers.get("Authorization");
    if (!auth) {
      return problemResponse({ code: "unauthorized", detail: "Missing Authorization header" }, corsHeaders);
    }
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: auth } } },
    );
    const { data: claims } = await userClient.auth.getClaims(auth.replace("Bearer ", ""));
    if (!claims?.claims?.sub) {
      return problemResponse({ code: "unauthorized", detail: "Invalid session" }, corsHeaders);
    }
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: roleRows } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", claims.claims.sub);
    const roles = (roleRows ?? []).map((r: { role: string }) => r.role);
    if (!roles.some((r: string) => ["admin", "super_admin", "marketing_manager"].includes(r))) {
      return problemResponse({ code: "forbidden", detail: "Admin role required" }, corsHeaders);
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

    const vars = body.variables ?? {};
    const subject = render(tpl.subject, vars);
    const html = render(tpl.html_body, vars);
    const text = tpl.text_body ? render(tpl.text_body, vars) : undefined;
    const from = body.from ?? "DocTools <no-reply@doctools.app>";
    const toArr = Array.isArray(body.to) ? body.to : [body.to];

    const result = await withIdempotency({
      req,
      scope: `send-email:${claims.claims.sub}`,
      userId: claims.claims.sub,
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
        const json = await res.json();
        const ok = res.ok;

        await admin.from("email_logs").insert({
          to_email: toArr.join(","),
          from_email: from,
          template_slug: body.template,
          subject,
          status: ok ? "sent" : "failed",
          provider: "resend",
          provider_message_id: json?.id ?? null,
          error: ok ? null : JSON.stringify(json),
          variables: vars,
          sent_at: ok ? new Date().toISOString() : null,
        });

        return {
          status: ok ? 200 : 502,
          response: { ok, id: json?.id ?? null, error: ok ? null : json },
        };
      },
    });

    if (result.status === 502) {
      return problemResponse(
        {
          code: "internal",
          title: "email provider failed",
          detail: "Upstream email provider rejected the request",
          extensions: { provider_error: (result.response as any)?.error ?? null },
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
