// Wave 4: One-click unsubscribe endpoint.
// GET /functions/v1/unsubscribe?token=... -> HTML confirmation page, consumes token.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function page(title: string, body: string, status = 200) {
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{font-family:system-ui;background:#0B1220;color:#E5E7EB;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}main{max-width:480px;padding:2rem;text-align:center}h1{color:#5B8CFF;margin-bottom:1rem}a{color:#5B8CFF}</style></head><body><main>${body}</main></body></html>`,
    { status, headers: { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" } },
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  if (!token) return page("Missing token", "<h1>Missing token</h1><p>This unsubscribe link is incomplete.</p>", 400);

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);
  const { data, error } = await supabase.rpc("consume_unsubscribe_token", { _token: token });

  if (error || !data || (Array.isArray(data) && data.length === 0)) {
    return page(
      "Link invalid or expired",
      "<h1>Link invalid</h1><p>This unsubscribe link has expired or was already used.</p>",
      410,
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  const category = (row as { category?: string })?.category ?? "email";
  return page(
    "Unsubscribed",
    `<h1>You are unsubscribed</h1><p>You will no longer receive ${category} emails from DocTools.</p><p><a href="/settings/notifications">Manage all preferences</a></p>`,
  );
});
