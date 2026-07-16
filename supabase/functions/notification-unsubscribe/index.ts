// One-click unsubscribe endpoint.
// GET /notification-unsubscribe?token=... -> validates token in
// public.notification_unsubscribe_tokens, disables email preference for its
// category, marks the token used, and returns an HTML confirmation page.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const html = (body: string, status = 200) =>
  new Response(
    `<!doctype html><html><head><meta charset="utf-8"><title>Unsubscribe | DocTools</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  body{font-family:Inter,system-ui,sans-serif;background:#0B1220;color:#E5E7EB;
       display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
  .card{max-width:480px;padding:32px;background:#111827;border:1px solid #1F2937;border-radius:12px}
  h1{font-family:'Space Grotesk',sans-serif;color:#5B8CFF;margin:0 0 12px}
  p{line-height:1.55;color:#9CA3AF}
  a{color:#5B8CFF}
</style></head><body><div class="card">${body}</div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const token = url.searchParams.get("token");
    if (!token) return html("<h1>Invalid link</h1><p>Missing token.</p>", 400);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: row } = await admin
      .from("notification_unsubscribe_tokens")
      .select("id, user_id, category, expires_at, used_at")
      .eq("token", token)
      .maybeSingle();

    if (!row) return html("<h1>Link not found</h1><p>This unsubscribe link is invalid.</p>", 404);
    if (row.used_at) return html("<h1>Already unsubscribed</h1><p>You are already opted out of this category.</p>");
    if (row.expires_at && new Date(row.expires_at) < new Date()) {
      return html("<h1>Link expired</h1><p>Please update your preferences in account settings.</p>", 410);
    }

    // Disable the email preference for this user + category (idempotent upsert).
    const { error: upErr } = await admin.from("notification_preferences").upsert(
      {
        user_id: row.user_id,
        channel: "email",
        category: row.category,
        enabled: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,channel,category" },
    );
    if (upErr) throw upErr;

    await admin
      .from("notification_unsubscribe_tokens")
      .update({ used_at: new Date().toISOString() })
      .eq("id", row.id);

    return html(
      `<h1>You're unsubscribed</h1>
       <p>You will no longer receive <strong>${row.category}</strong> emails from DocTools.</p>
       <p>Change your mind? <a href="/account/notifications">Manage preferences</a>.</p>`,
    );
  } catch (e) {
    return html(`<h1>Something went wrong</h1><p>${e instanceof Error ? e.message : "unknown_error"}</p>`, 500);
  }
});
