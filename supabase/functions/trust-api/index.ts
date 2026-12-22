// Volume 12 | Trust & compliance API.
// Public + authenticated endpoints for DSR filing/tracking, evidence
// artifact download (signed URLs when private), and legal hold changes.
// All state changes emit audit + service events for admin visibility.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";
import { activeRoles } from "../_shared/active-roles.ts";
import { privateDownloadResponse } from "../_shared/private-download.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const DSR_KINDS = ["access", "erasure", "rectification", "portability"] as const;
type DsrKind = typeof DSR_KINDS[number];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function audit(action: string, entity_type: string, entity_id: string, diff: unknown) {
  await admin.rpc("log_audit", {
    _action: action, _entity_type: entity_type, _entity_id: entity_id,
    _diff: diff as never,
  });
}

async function emit(event_name: string, aggregate_type: string, aggregate_id: string, payload: unknown) {
  await admin.rpc("emit_service_event", {
    _event_name: event_name, _aggregate_type: aggregate_type,
    _aggregate_id: aggregate_id, _payload: payload as never,
  });
}

async function requireAdmin(req: Request): Promise<{ user_id: string } | Response> {
  const auth = req.headers.get("Authorization") ?? "";
  const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!jwt) return json({ error: "unauthorized" }, 401);
  const { data: userRes } = await admin.auth.getUser(jwt);
  const uid = userRes?.user?.id;
  if (!uid) return json({ error: "unauthorized" }, 401);
  const roles = await activeRoles(admin, uid);
  const isAdmin = (roles ?? []).some((r: any) => r.role === "admin" || r.role === "super_admin");
  if (!isAdmin) return json({ error: "forbidden" }, 403);
  return { user_id: uid };
}

async function userFromReq(req: Request): Promise<string | null> {
  const auth = req.headers.get("Authorization") ?? "";
  const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!jwt) return null;
  const { data } = await admin.auth.getUser(jwt);
  return data?.user?.id ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*\/trust-api/, "").replace(/^\//, "") ||
    url.searchParams.get("path") || "";
  const ip = ipFromRequest(req);

  try {
    // ---------------- Public trust snapshot ----------------
    if (req.method === "GET" && (path === "" || path === "snapshot")) {
      const [ev, subs] = await Promise.all([
        admin.from("evidence_artifacts")
          .select("control_id, artifact_type, summary, collected_at")
          .eq("is_public", true).order("collected_at", { ascending: false }).limit(50),
        admin.from("subprocessors").select("name, purpose, region, website").order("name"),
      ]);
      return json({
        evidence: ev.data ?? [],
        subprocessors: subs.data ?? [],
        generated_at: new Date().toISOString(),
      });
    }

    // ---------------- DSR submit ----------------
    if (req.method === "POST" && path === "dsr") {
      if (!(await rateLimit(`trust:dsr:${ip}`, 5, 60))) {
        return json({ error: "rate_limited" }, 429);
      }
      const body = await req.json().catch(() => ({}));
      const kind = body.kind as DsrKind;
      const subject_email = String(body.subject_email ?? "").trim().toLowerCase();
      if (!DSR_KINDS.includes(kind)) return json({ error: "invalid_kind" }, 400);
      if (!subject_email || !subject_email.includes("@") || subject_email.length > 254) {
        return json({ error: "invalid_email" }, 400);
      }
      const subject_user_id = await userFromReq(req);
      const { data, error } = await admin.from("dsr_requests").insert({
        subject_email, subject_user_id, kind,
        region: body.region ?? null,
        notes: typeof body.notes === "string" ? body.notes.slice(0, 2000) : null,
        status: "pending_verification",
      }).select("id, kind, status, requested_at").single();
      if (error) return json({ error: error.message }, 400);
      await audit("compliance.dsr.file", "dsr_request", data.id, { kind, via: "trust-api" });
      await emit("compliance.dsr.filed", "dsr_request", data.id, { kind });
      return json({ request: data }, 201);
    }

    // ---------------- DSR track (own) ----------------
    if (req.method === "GET" && path.startsWith("dsr/")) {
      const id = path.slice(4);
      const uid = await userFromReq(req);
      if (!uid) return json({ error: "unauthorized" }, 401);
      const { data, error } = await admin.from("dsr_requests")
        .select("id, kind, status, requested_at, verified_at, completed_at, subject_user_id")
        .eq("id", id).maybeSingle();
      if (error || !data) return json({ error: "not_found" }, 404);
      if (data.subject_user_id !== uid) return json({ error: "forbidden" }, 403);
      const { data: exps } = await admin.from("dsr_exports")
        .select("id, size_bytes, expires_at, created_at, storage_path")
        .eq("request_id", id).order("created_at", { ascending: false });
      return json({ request: data, exports: exps ?? [] });
    }

    // ---------------- DSR admin transition ----------------
    if (req.method === "POST" && path.startsWith("dsr/") && path.endsWith("/transition")) {
      const gate = await requireAdmin(req);
      if (gate instanceof Response) return gate;
      const id = path.slice(4, -"/transition".length);
      const body = await req.json().catch(() => ({}));
      const next = String(body.status ?? "");
      const allowed: Record<string, string[]> = {
        pending_verification: ["verified", "rejected"],
        verified: ["in_progress", "rejected"],
        in_progress: ["completed", "failed"],
      };
      const { data: current } = await admin.from("dsr_requests")
        .select("status").eq("id", id).maybeSingle();
      if (!current) return json({ error: "not_found" }, 404);
      if (!(allowed[current.status] ?? []).includes(next)) {
        return json({ error: "invalid_transition", from: current.status, to: next }, 409);
      }
      const patch: Record<string, unknown> = { status: next };
      if (next === "verified") patch.verified_at = new Date().toISOString();
      if (next === "completed" || next === "failed" || next === "rejected") {
        patch.completed_at = new Date().toISOString();
      }
      const { error } = await admin.from("dsr_requests").update(patch).eq("id", id);
      if (error) return json({ error: error.message }, 400);
      await audit(`compliance.dsr.${next}`, "dsr_request", id, { from: current.status, actor: gate.user_id });
      await emit(`compliance.dsr.${next}`, "dsr_request", id, { from: current.status });
      return json({ ok: true, status: next });
    }

    // ---------------- Evidence download ----------------
    if (req.method === "GET" && path.startsWith("evidence/")) {
      const id = path.slice("evidence/".length);
      const { data: art } = await admin.from("evidence_artifacts")
        .select("id, control_id, artifact_type, summary, payload, is_public, collected_at")
        .eq("id", id).maybeSingle();
      if (!art) return json({ error: "not_found" }, 404);
      if (!art.is_public) {
        const gate = await requireAdmin(req);
        if (gate instanceof Response) return gate;
        await audit("compliance.evidence.download", "evidence_artifact", id, { actor: gate.user_id });
      }
      return json(art);
    }

    // ---------------- DSR export download (signed URL) ----------------
    if (req.method === "GET" && path.startsWith("export/")) {
      const id = path.slice("export/".length);
      const uid = await userFromReq(req);
      if (!uid) return json({ error: "unauthorized" }, 401);
      const { data: exp } = await admin.from("dsr_exports")
        .select("id, request_id, storage_path, expires_at, dsr_requests!inner(subject_user_id)")
        .eq("id", id).maybeSingle();
      if (!exp) return json({ error: "not_found" }, 404);
      const owner = (exp as any).dsr_requests?.subject_user_id;
      if (owner !== uid) {
        const gate = await requireAdmin(req);
        if (gate instanceof Response) return gate;
      }
      if (exp.expires_at && new Date(exp.expires_at) < new Date()) {
        return json({ error: "expired" }, 410);
      }
      if (!exp.storage_path) return json({ error: "not_ready" }, 409);
      const { data: signed, error } = await admin.storage
        .from("dsr-exports").createSignedUrl(exp.storage_path, 15);
      if (error) return json({ error: error.message }, 500);
      await audit("compliance.dsr.export.download", "dsr_export", id, { by: uid });
      return privateDownloadResponse({
        signedUrl: signed.signedUrl,
        filename: exp.storage_path.split("/").pop() || "privacy-export",
        mimeType: "application/octet-stream",
        corsHeaders,
      });
    }

    // ---------------- Legal holds (admin) ----------------
    if (path === "legal-holds") {
      const gate = await requireAdmin(req);
      if (gate instanceof Response) return gate;
      if (req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        if (!body?.scope || !body?.reason) return json({ error: "invalid_input" }, 400);
        const { data, error } = await admin.from("legal_holds").insert({
          scope: String(body.scope).slice(0, 200),
          subject_id: body.subject_id ?? null,
          reason: String(body.reason).slice(0, 1000),
          citation: body.citation ? String(body.citation).slice(0, 500) : null,
        }).select().single();
        if (error) return json({ error: error.message }, 400);
        await audit("compliance.legal_hold.place", "legal_hold", data.id, { actor: gate.user_id });
        await emit("compliance.legal_hold.placed", "legal_hold", data.id, { scope: data.scope });
        return json({ hold: data }, 201);
      }
    }

    if (req.method === "POST" && path.startsWith("legal-holds/") && path.endsWith("/release")) {
      const gate = await requireAdmin(req);
      if (gate instanceof Response) return gate;
      const id = path.slice("legal-holds/".length, -"/release".length);
      const body = await req.json().catch(() => ({}));
      const reason = String(body.reason ?? "").slice(0, 1000);
      if (!reason) return json({ error: "reason_required" }, 400);
      const { error } = await admin.from("legal_holds")
        .update({ released_at: new Date().toISOString(), release_reason: reason })
        .eq("id", id).is("released_at", null);
      if (error) return json({ error: error.message }, 400);
      await audit("compliance.legal_hold.release", "legal_hold", id, { actor: gate.user_id, reason });
      await emit("compliance.legal_hold.released", "legal_hold", id, { reason });
      return json({ ok: true });
    }

    return json({ error: "not_found", path }, 404);
  } catch (e) {
    console.error("trust-api", e);
    return json({ error: "internal" }, 500);
  }
});
