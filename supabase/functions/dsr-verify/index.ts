// Volume 12 | DSR email verification (signed token, single-use, 24h expiry).
// - POST /dsr-verify/send { request_id }: issues an HMAC-signed token and sends
//   the verification email via the built-in send-transactional-email function.
// - GET  /dsr-verify?token=... : verifies the token and transitions the DSR
//   request from pending_verification -> verified.
// Tokens are stateless (HMAC over request_id + expiry) so no schema change is
// required. Verification uses a dedicated server-only signing secret.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { requirePlatformAdminRequest } from "../_shared/authz.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const SIGNING_KEY = Deno.env.get("DSR_SIGNING_SECRET");

const TOKEN_TTL_SECONDS = 24 * 60 * 60;

function b64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const raw = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return new Uint8Array([...raw].map((c) => c.charCodeAt(0)));
}
async function hmac(payload: string): Promise<string> {
  if (!SIGNING_KEY) throw new Error("dsr_signing_key_not_configured");
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(SIGNING_KEY),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return b64url(new Uint8Array(sig));
}
async function issueToken(requestId: string): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const payload = `${requestId}.${exp}`;
  const sig = await hmac(payload);
  return b64url(new TextEncoder().encode(payload)) + "." + sig;
}
async function verifyToken(token: string): Promise<{ request_id: string } | { error: string }> {
  if (token.length > 512) return { error: "malformed" };
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return { error: "malformed" };
  const payload = new TextDecoder().decode(b64urlDecode(payloadB64));
  const [request_id, expStr] = payload.split(".");
  const exp = Number(expStr);
  if (!request_id || !exp) return { error: "malformed" };
  if (exp * 1000 < Date.now()) return { error: "expired" };
  const expected = await hmac(payload);
  // Constant-time compare
  if (expected.length !== sig.length) return { error: "invalid" };
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) return { error: "invalid" };
  return { request_id };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function siteOrigin(): string {
  return "https://thedoctools.lovable.app";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (!SIGNING_KEY) return json({ error: "verification_unavailable" }, 503);
  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*\/dsr-verify/, "").replace(/^\//, "");

  try {
    // Issue + send verification email
    if (req.method === "POST" && (path === "send" || path === "")) {
      const authDenied = await requirePlatformAdminRequest(req);
      if (authDenied) return authDenied;
      const body = await req.json().catch(() => null) as Record<string, unknown> | null;
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return json({ error: "invalid_body" }, 400);
      }
      const request_id = typeof body.request_id === "string" ? body.request_id : "";
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request_id)) {
        return json({ error: "valid_request_id_required" }, 400);
      }
      const { data: dsr } = await admin.from("dsr_requests")
        .select("id, subject_email, kind, status").eq("id", request_id).maybeSingle();
      if (!dsr) return json({ error: "not_found" }, 404);
      if (dsr.status !== "pending_verification") {
        return json({ error: "not_pending", status: dsr.status }, 409);
      }
      const token = await issueToken(request_id);
      const verify_url = `${siteOrigin()}/privacy/verify?token=${encodeURIComponent(token)}`;

      // Best-effort transactional email; do not fail the request if unavailable.
      try {
        await admin.functions.invoke("send-transactional-email", {
          body: {
            to: dsr.subject_email,
            subject: "Verify your data request",
            template: "generic",
            data: {
              heading: "Verify your data request",
              body: `We received a ${dsr.kind} request for your data. Confirm it by clicking the link below. This link expires in 24 hours.`,
              cta: { label: "Verify request", url: verify_url },
            },
          },
        });
      } catch (e) {
        console.warn("dsr-verify: email send failed", e);
      }
      await admin.rpc("log_audit", {
        _action: "compliance.dsr.verify.send", _entity_type: "dsr_request",
        _entity_id: request_id, _diff: {} as never,
      });
      return json({ ok: true, expires_in: TOKEN_TTL_SECONDS });
    }

    // Verify (public, single-use, transitions to verified)
    if (req.method === "GET") {
      const token = url.searchParams.get("token") ?? "";
      if (!token) return json({ error: "token_required" }, 400);
      const res = await verifyToken(token);
      if ("error" in res) return json(res, 400);
      const { data: dsr } = await admin.from("dsr_requests")
        .select("id, status").eq("id", res.request_id).maybeSingle();
      if (!dsr) return json({ error: "not_found" }, 404);
      if (dsr.status === "verified" || dsr.status === "in_progress" || dsr.status === "completed") {
        return json({ ok: true, status: dsr.status, already: true });
      }
      if (dsr.status !== "pending_verification") {
        return json({ error: "invalid_state", status: dsr.status }, 409);
      }
      const { error } = await admin.from("dsr_requests")
        .update({ status: "verified", verified_at: new Date().toISOString() })
        .eq("id", res.request_id);
      if (error) return json({ error: error.message }, 400);
      await admin.rpc("log_audit", {
        _action: "compliance.dsr.verified", _entity_type: "dsr_request",
        _entity_id: res.request_id, _diff: { via: "email_link" } as never,
      });
      await admin.rpc("emit_service_event", {
        _event_name: "compliance.dsr.verified", _aggregate_type: "dsr_request",
        _aggregate_id: res.request_id, _payload: {} as never,
      });
      return json({ ok: true, status: "verified" });
    }

    return json({ error: "method_not_allowed" }, 405);
  } catch (e) {
    console.error("dsr-verify", e);
    return json({ error: "internal" }, 500);
  }
});
