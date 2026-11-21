// Notification digest builder.
// Scans public.notification_digests where next_send_at <= now(), collects
// recent notifications for each user, sends a single roll-up email via Resend,
// then advances next_send_at based on frequency (daily / weekly).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { problemResponse } from "../_shared/problem.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";

const FREQ_MS: Record<string, number> = {
  daily: 24 * 3600 * 1000,
  weekly: 7 * 24 * 3600 * 1000,
};

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!),
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = authenticateCronRequest(req);
  if (authDenied) return authDenied;
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const nowIso = new Date().toISOString();
    const { data: schedules, error: sErr } = await admin
      .from("notification_digests")
      .select("id, user_id, frequency, next_send_at, last_sent_at")
      .neq("frequency", "off")
      .lte("next_send_at", nowIso)
      .limit(200);
    if (sErr) throw sErr;

    const results = { processed: 0, sent: 0, empty: 0, failed: 0 };
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const APP_URL = Deno.env.get("APP_URL") ?? "https://thedoctools.lovable.app";

    for (const s of schedules ?? []) {
      results.processed++;
      try {
        const since = s.last_sent_at ?? new Date(Date.now() - (FREQ_MS[s.frequency] ?? FREQ_MS.daily)).toISOString();

        const { data: notes } = await admin
          .from("notifications")
          .select("id, type, title, body, link, created_at")
          .eq("user_id", s.user_id)
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(50);

        const advance = FREQ_MS[s.frequency] ?? FREQ_MS.daily;
        const nextSend = new Date(Date.now() + advance).toISOString();

        if (!notes || notes.length === 0) {
          await admin
            .from("notification_digests")
            .update({ next_send_at: nextSend, updated_at: nowIso })
            .eq("id", s.id);
          results.empty++;
          continue;
        }

        // Resolve recipient email.
        const { data: prof } = await admin
          .from("profiles")
          .select("email, full_name")
          .eq("id", s.user_id)
          .maybeSingle();
        const to = prof?.email;
        if (!to) {
          await admin
            .from("notification_digests")
            .update({ next_send_at: nextSend, updated_at: nowIso })
            .eq("id", s.id);
          results.empty++;
          continue;
        }
        if (!RESEND_API_KEY) throw new Error("resend_not_configured");

        // Mint unsubscribe token for the digest opt-out.
        const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
        await admin.from("notification_unsubscribe_tokens").insert({
          user_id: s.user_id,
          token,
          category: "digest",
          expires_at: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString(),
        });
        const unsubUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/notification-unsubscribe?token=${token}`;

        const rows = notes.map((n) => {
          const title = esc(n.title ?? n.type);
          const body = n.body ? `<div style="color:#6B7280;font-size:13px;margin-top:4px">${esc(n.body)}</div>` : "";
          const link = n.link ? `${APP_URL}${n.link.startsWith("/") ? n.link : "/" + n.link}` : `${APP_URL}/notifications`;
          return `<tr><td style="padding:12px 0;border-bottom:1px solid #E5E7EB">
            <a href="${esc(link)}" style="color:#0B1220;text-decoration:none;font-weight:600">${title}</a>
            ${body}
          </td></tr>`;
        }).join("");

        const subject = `Your ${s.frequency} DocTools digest | ${notes.length} update${notes.length === 1 ? "" : "s"}`;
        const greeting = prof?.full_name ? `Hi ${esc(prof.full_name.split(" ")[0])},` : "Hi there,";
        const html = `<!doctype html><html><body style="font-family:Inter,system-ui,sans-serif;background:#F9FAFB;padding:24px;margin:0">
<table style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:24px" cellpadding="0" cellspacing="0">
<tr><td>
<h1 style="font-family:'Space Grotesk',sans-serif;color:#5B8CFF;margin:0 0 12px">DocTools digest</h1>
<p style="color:#374151;line-height:1.55">${greeting} here's what you missed since your last digest.</p>
<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px">${rows}</table>
<p style="margin-top:24px"><a href="${APP_URL}/notifications" style="background:#5B8CFF;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">View all notifications</a></p>
</td></tr>
</table>
<p style="text-align:center;color:#6B7280;font-size:12px;margin-top:16px">
You're receiving this ${s.frequency} digest from DocTools.
<a href="${unsubUrl}" style="color:#5B8CFF">Unsubscribe</a>.
</p>
</body></html>`;

        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "DocTools <no-reply@doctools.app>",
            to: [to],
            subject,
            html,
            headers: {
              "List-Unsubscribe": `<${unsubUrl}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          }),
        });
        const json = await res.json();

        await admin.from("email_logs").insert({
          to_email: to,
          from_email: "no-reply@doctools.app",
          template_slug: `digest.${s.frequency}`,
          subject,
          status: res.ok ? "sent" : "failed",
          provider: "resend",
          provider_message_id: json?.id ?? null,
          error: res.ok ? null : JSON.stringify(json),
          variables: { count: notes.length, since },
          user_id: s.user_id,
          sent_at: res.ok ? new Date().toISOString() : null,
        });

        if (!res.ok) throw new Error(`resend_${res.status}`);

        await admin
          .from("notification_digests")
          .update({
            last_sent_at: new Date().toISOString(),
            next_send_at: nextSend,
            updated_at: nowIso,
          })
          .eq("id", s.id);
        results.sent++;
      } catch (e) {
        console.error("digest failed for", s.user_id, e);
        results.failed++;
      }
    }

    return new Response(JSON.stringify(results), { status: 200, headers: jsonHeaders });
  } catch (e) {
    return problemResponse(
      { code: "internal", detail: e instanceof Error ? e.message : "digest_failed" },
      corsHeaders,
    );
  }
});
