// Resend email edge function.
// Renders a stored template from public.email_templates, sends via Resend API,
// and logs the result to public.email_logs. Requires an admin-only caller
// (verifies caller has role admin/super_admin) plus rate-limiting.
// Secrets: RESEND_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";

interface SendEmailPayload {
  to: string | string[];
  template: string;
  variables?: Record<string, string>;
  from?: string;
  reply_to?: string;
}

function render(tpl: string, vars: Record<string, string> = {}) {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!(await rateLimit(`send-email:${ipFromRequest(req)}`, 30, 60))) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // AuthN + AuthZ: only admins may trigger arbitrary templated sends.
    const auth = req.headers.get("Authorization");
    if (!auth) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: auth } } },
    );
    const { data: claims } = await userClient.auth.getClaims(auth.replace("Bearer ", ""));
    if (!claims?.claims?.sub) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: roleRows } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", claims.claims.sub);
    const roles = (roleRows ?? []).map((r: any) => r.role);
    if (!roles.some((r: string) => ["admin", "super_admin", "marketing_manager"].includes(r))) {
      return new Response(JSON.stringify({ error: "forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }


    const body = (await req.json()) as SendEmailPayload;
    if (!body?.to || !body?.template) {
      return new Response(JSON.stringify({ error: "to and template are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: tpl, error: tplErr } = await supabase
      .from("email_templates")
      .select("subject, html_body, text_body, is_active")
      .eq("slug", body.template)
      .maybeSingle();

    if (tplErr || !tpl || !tpl.is_active) {
      return new Response(JSON.stringify({ error: "template not found or inactive" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const vars = body.variables ?? {};
    const subject = render(tpl.subject, vars);
    const html = render(tpl.html_body, vars);
    const text = tpl.text_body ? render(tpl.text_body, vars) : undefined;
    const from = body.from ?? "DocTools <no-reply@doctools.app>";
    const toArr = Array.isArray(body.to) ? body.to : [body.to];

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: toArr,
        subject,
        html,
        text,
        reply_to: body.reply_to,
      }),
    });

    const json = await res.json();
    const ok = res.ok;

    await supabase.from("email_logs").insert({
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

    return new Response(JSON.stringify({ ok, id: json?.id ?? null, error: ok ? null : json }), {
      status: ok ? 200 : 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
