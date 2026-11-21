// Dispatch outbound webhook events with HMAC signing + delivery logging.
// P9 | User-controlled URLs are routed through `safeFetch` to prevent SSRF
// (loopback, RFC1918, link-local, cloud-metadata, non-http(s), redirects).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest, enforceRateLimit } from "../_shared/rate-limit.ts";
import { safeFetch } from "../_shared/ssrf.ts";



interface Body {
  event: string;
  payload: unknown;
  workspace_id?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!serviceKey || req.headers.get("Authorization") !== `Bearer ${serviceKey}`) {
    return json({ error: "unauthorized" }, 401);
  }
  try {
    if (!(await rateLimit(`webhook-dispatch:${ipFromRequest(req)}`, 120, 60))) {
      return json({ error: "rate_limited" }, 429);
    }
    // Per-user (JWT) bucket for authenticated callers | 30 dispatches/min.
    const userLimited = await enforceRateLimit(req, "webhook-dispatch", 30, 60, corsHeaders);
    if (userLimited) return userLimited;
    const supabase = createClient(

      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const body: Body = await req.json();
    if (!body.event) return json({ error: "event required" }, 400);

    let q = supabase.from("webhooks").select("*").eq("is_active", true);
    if (body.workspace_id) q = q.eq("workspace_id", body.workspace_id);
    const { data: hooks = [] } = await q;

    const results = [];
    for (const hook of hooks || []) {
      if (Array.isArray(hook.events) && !hook.events.includes(body.event)) continue;
      const payloadStr = JSON.stringify({ event: body.event, data: body.payload, at: new Date().toISOString() });
      const sig = await hmac(hook.secret ?? "", payloadStr);
      let status = 0, respBody = "";
      try {
        const r = await safeFetch(hook.url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-signature": sig,
            "x-event": body.event,
          },
          body: payloadStr,
        }, { timeoutMs: 8000, maxBytes: 65536 });
        status = r.status;
        respBody = (await r.text()).slice(0, 2000);
      } catch (e) {
        respBody = String(e);
        // SSRF and timeout errors are logged as failed deliveries, not thrown.
      }

      await supabase.from("webhook_deliveries").insert({
        webhook_id: hook.id,
        event: body.event,
        payload: body.payload,
        response_status: status,
        response_body: respBody,
        success: status >= 200 && status < 300,
      });
      results.push({ hook_id: hook.id, status });
    }
    return json({ ok: true, delivered: results });
  } catch (e) {
    console.error("webhook-dispatch error", e);
    return json({ error: String(e) }, 500);
  }
});

async function hmac(secret: string, msg: string) {
  if (!secret) return "";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return "sha256=" + Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
