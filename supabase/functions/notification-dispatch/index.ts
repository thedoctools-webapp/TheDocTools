// Notification dispatcher.
// Drains public.notification_dispatch_jobs (status = 'queued', scheduled_for <= now)
// and delivers each job to its channel:
//   - "inapp"  -> insert into public.notifications
//   - "email"  -> render public.email_templates row + POST to Resend
// Preferences (public.notification_preferences) gate non-mandatory categories.
// Called on a schedule or ad-hoc; safe to re-run.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { problemResponse } from "../_shared/problem.ts";
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";

const MANDATORY_CATEGORIES = new Set(["transactional", "security"]);
const BATCH = 100;

function render(tpl: string, vars: Record<string, unknown> = {}) {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => {
    const v = vars[k];
    return v == null ? "" : String(v);
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = await requirePlatformAdminOrCronRequest(req);
  if (authDenied) return authDenied;
  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const nowIso = new Date().toISOString();
    const { data: jobs, error: qErr } = await admin
      .from("notification_dispatch_jobs")
      .select("*")
      .eq("status", "queued")
      .lte("scheduled_for", nowIso)
      .order("scheduled_for", { ascending: true })
      .limit(BATCH);
    if (qErr) throw qErr;

    const results = { processed: 0, sent: 0, skipped: 0, failed: 0 };
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

    for (const job of jobs ?? []) {
      results.processed++;
      // Claim the row (optimistic).
      const { data: claimed } = await admin
        .from("notification_dispatch_jobs")
        .update({ status: "sending", attempts: (job.attempts ?? 0) + 1, updated_at: nowIso })
        .eq("id", job.id)
        .eq("status", "queued")
        .select("id")
        .maybeSingle();
      if (!claimed) continue;

      try {
        // Load template.
        const { data: tpl } = await admin
          .from("email_templates")
          .select("subject, html_body, text_body, category, is_active")
          .eq("slug", job.template_slug)
          .maybeSingle();
        if (!tpl || !tpl.is_active) throw new Error("template_missing");
        const category: string = tpl.category ?? "product";

        // Respect preferences (unless mandatory).
        if (!MANDATORY_CATEGORIES.has(category) && job.user_id) {
          const { data: pref } = await admin
            .from("notification_preferences")
            .select("enabled")
            .eq("user_id", job.user_id)
            .eq("channel", job.channel)
            .eq("category", category)
            .maybeSingle();
          if (pref && pref.enabled === false) {
            await admin
              .from("notification_dispatch_jobs")
              .update({ status: "skipped", sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
              .eq("id", job.id);
            results.skipped++;
            continue;
          }
        }

        const vars = (job.variables ?? {}) as Record<string, unknown>;
        const subject = render(tpl.subject, vars);

        if (job.channel === "inapp") {
          if (!job.user_id) throw new Error("user_id_required_for_inapp");
          const { error: insErr } = await admin.from("notifications").insert({
            user_id: job.user_id,
            type: job.template_slug,
            title: subject,
            body: tpl.text_body ? render(tpl.text_body, vars) : null,
            link: (vars.link as string) ?? null,
            payload: vars,
          });
          if (insErr) throw insErr;
        } else if (job.channel === "email") {
          if (!RESEND_API_KEY) throw new Error("resend_not_configured");
          const to = job.recipient;
          if (!to) throw new Error("recipient_required");

          // Mint one-click unsubscribe token for non-mandatory categories.
          let unsubUrl: string | null = null;
          if (!MANDATORY_CATEGORIES.has(category) && job.user_id) {
            const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
            const expiresAt = new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString();
            const { error: tokErr } = await admin.from("notification_unsubscribe_tokens").insert({
              user_id: job.user_id,
              token,
              category,
              expires_at: expiresAt,
            });
            if (!tokErr) {
              const appUrl = Deno.env.get("APP_URL") ?? "https://thedoctools.lovable.app";
              const fnBase = `${Deno.env.get("SUPABASE_URL")}/functions/v1/notification-unsubscribe`;
              unsubUrl = `${fnBase}?token=${token}`;
              void appUrl;
            }
          }

          const varsWithUnsub = { ...vars, unsubscribe_url: unsubUrl ?? "" };
          let htmlBody = render(tpl.html_body, varsWithUnsub);
          const text = tpl.text_body ? render(tpl.text_body, varsWithUnsub) : undefined;
          if (unsubUrl && !/unsubscribe_url|{{\s*unsubscribe/i.test(tpl.html_body)) {
            htmlBody += `<hr style="margin-top:32px;border:none;border-top:1px solid #E5E7EB"/>
<p style="font:12px Inter,sans-serif;color:#6B7280;text-align:center;margin:16px 0">
You received this because you're subscribed to ${category} emails from DocTools.
<a href="${unsubUrl}" style="color:#5B8CFF">Unsubscribe</a>.
</p>`;
          }

          const headers: Record<string, string> = {
            Authorization: `Bearer ${RESEND_API_KEY}`,
            "Content-Type": "application/json",
          };
          if (unsubUrl) {
            headers["List-Unsubscribe"] = `<${unsubUrl}>`;
            headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
          }
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers,
            body: JSON.stringify({
              from: "DocTools <no-reply@doctools.app>",
              to: [to],
              subject,
              html: htmlBody,
              text,
              headers: unsubUrl
                ? {
                    "List-Unsubscribe": `<${unsubUrl}>`,
                    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                  }
                : undefined,
            }),
          });
          const json = await res.json();
          await admin.from("email_logs").insert({
            to_email: to,
            from_email: "no-reply@doctools.app",
            template_slug: job.template_slug,
            subject,
            status: res.ok ? "sent" : "failed",
            provider: "resend",
            provider_message_id: json?.id ?? null,
            error: res.ok ? null : JSON.stringify(json),
            variables: varsWithUnsub,
            user_id: job.user_id ?? null,
            sent_at: res.ok ? new Date().toISOString() : null,
          });
          if (!res.ok) throw new Error(`resend_${res.status}`);
        } else {
          throw new Error(`unsupported_channel:${job.channel}`);
        }

        await admin
          .from("notification_dispatch_jobs")
          .update({ status: "sent", sent_at: new Date().toISOString(), updated_at: new Date().toISOString(), last_error: null })
          .eq("id", job.id);
        results.sent++;
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const attempts = (job.attempts ?? 0) + 1;
        const max = job.max_attempts ?? 5;
        const nextStatus = attempts >= max ? "failed" : "queued";
        await admin
          .from("notification_dispatch_jobs")
          .update({
            status: nextStatus,
            last_error: message,
            updated_at: new Date().toISOString(),
          })
          .eq("id", job.id);
        results.failed++;
      }
    }

    return new Response(JSON.stringify(results), { status: 200, headers: jsonHeaders });
  } catch (e) {
    return problemResponse(
      { code: "internal", detail: e instanceof Error ? e.message : "dispatch_failed" },
      corsHeaders,
    );
  }
});
