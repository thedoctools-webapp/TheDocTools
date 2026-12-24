// Volume 12 | SOC 2 evidence bundle auto-export.
// Admin-only. Assembles a review-safe bundle of evidence artifacts, active
// subprocessors, active legal holds, DSR SLA stats, and residency posture,
// uploads it to the 'compliance-bundles' storage bucket, and records an
// evidence_artifacts row so auditors can pull historical bundles.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { activeRoles } from "../_shared/active-roles.ts";
import { privateDownloadResponse } from "../_shared/private-download.ts";
import { readAllRows } from "../_shared/read-all.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function requireAdmin(req: Request) {
  const auth = req.headers.get("Authorization") ?? "";
  const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!jwt) return { error: json({ error: "unauthorized" }, 401) };
  const { data } = await admin.auth.getUser(jwt);
  const uid = data?.user?.id;
  if (!uid) return { error: json({ error: "unauthorized" }, 401) };
  const roles = await activeRoles(admin, uid);
  const ok = (roles ?? []).some((r: any) => r.role === "admin" || r.role === "super_admin");
  if (!ok) return { error: json({ error: "forbidden" }, 403) };
  return { user_id: uid };
}

async function ensureBucket() {
  const { data } = await admin.storage.getBucket("compliance-bundles");
  if (!data) {
    await admin.storage.createBucket("compliance-bundles", { public: false });
  }
}

async function assembleBundle() {
  const nowIso = new Date().toISOString();
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  // Every list is read in full; a failed read throws so no partial bundle is stored.
  const [evData, subsData, holdsData, dsrData, tenantsData] = await Promise.all([
    readAllRows<any>("evidence_artifacts", (from, to) =>
      admin.from("evidence_artifacts")
        .select("id, control_id, artifact_type, summary, is_public, collected_at, payload")
        .order("collected_at", { ascending: false }).order("id").range(from, to)),
    readAllRows<any>("subprocessors", (from, to) =>
      admin.from("subprocessors").select("*").order("name").order("id").range(from, to)),
    readAllRows<any>("legal_holds", (from, to) =>
      admin.from("legal_holds").select("*").is("released_at", null)
        .order("created_at").order("id").range(from, to)),
    readAllRows<any>("dsr_requests", (from, to) =>
      admin.from("dsr_requests")
        .select("id, kind, status, region, requested_at, verified_at, completed_at")
        .gte("requested_at", since).order("requested_at").order("id").range(from, to)),
    readAllRows<any>("tenants", (from, to) =>
      admin.from("tenants").select("id, slug, name, region, status").order("id").range(from, to)),
  ]);
  const ev = { data: evData }, subs = { data: subsData }, holds = { data: holdsData },
    dsr = { data: dsrData }, tenants = { data: tenantsData };

  const dsrRows = (dsr.data ?? []) as any[];
  const dsrByStatus = dsrRows.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});
  const completed = dsrRows.filter((r) => r.completed_at && r.requested_at);
  const meanTtcHours = completed.length === 0 ? null :
    Math.round(
      completed.reduce((s, r) =>
        s + (new Date(r.completed_at).getTime() - new Date(r.requested_at).getTime()), 0)
      / completed.length / 3_600_000,
    );

  const residency = ((tenants.data ?? []) as any[]).reduce<Record<string, number>>((a, t) => {
    const r = (t.region ?? "us").toLowerCase();
    a[r] = (a[r] ?? 0) + 1;
    return a;
  }, {});

  return {
    generated_at: nowIso,
    window: { since: new Date(Date.now() - 90 * 86_400_000).toISOString(), until: nowIso },
    controls: {
      total_artifacts: (ev.data ?? []).length,
      public_artifacts: (ev.data ?? []).filter((r: any) => r.is_public).length,
      by_control: (ev.data ?? []).reduce<Record<string, number>>((a, r: any) => {
        a[r.control_id] = (a[r.control_id] ?? 0) + 1;
        return a;
      }, {}),
      artifacts: ev.data ?? [],
    },
    subprocessors: subs.data ?? [],
    legal_holds: { active: holds.data ?? [] },
    dsr: {
      window_days: 90,
      total: dsrRows.length,
      by_status: dsrByStatus,
      mean_time_to_complete_hours: meanTtcHours,
      requests: dsrRows,
    },
    residency: {
      tenants_by_region: residency,
      total_tenants: (tenants.data ?? []).length,
    },
  };
}

Deno.serve(async (req): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const gate = await requireAdmin(req);
    if (gate.error) return gate.error;

    if (req.method === "GET") {
      // Preview without persisting.
      const bundle = await assembleBundle();
      return json(bundle);
    }

    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

    await ensureBucket();
    const bundle = await assembleBundle();
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const path = `soc2/${stamp}.json`;
    const bytes = new TextEncoder().encode(JSON.stringify(bundle, null, 2));

    const { error: upErr } = await admin.storage
      .from("compliance-bundles")
      .upload(path, bytes, { contentType: "application/json", upsert: false });
    if (upErr) return json({ error: upErr.message }, 500);

    const { data: ev } = await admin.from("evidence_artifacts").insert({
      control_id: "SOC2.bundle",
      artifact_type: "soc2_bundle",
      summary: `Auto-exported bundle (${bundle.controls.total_artifacts} artifacts, ${bundle.dsr.total} DSRs)`,
      payload: {
        path,
        size_bytes: bytes.byteLength,
        controls: bundle.controls.by_control,
        residency: bundle.residency.tenants_by_region,
      },
      is_public: false,
    }).select().single();

    await admin.rpc("log_audit", {
      _action: "compliance.bundle.export",
      _entity_type: "evidence_artifact",
      _entity_id: (ev as any)?.id ?? path,
      _diff: { path, size_bytes: bytes.byteLength } as never,
    });

    const { data: signed, error: signError } = await admin.storage
      .from("compliance-bundles")
      .createSignedUrl(path, 15);
    if (signError || !signed) return json({ error: "download_unavailable" }, 500);

    return await privateDownloadResponse({
      signedUrl: signed.signedUrl,
      filename: `soc2-${stamp}.json`,
      mimeType: "application/json",
      corsHeaders,
    });
  } catch (e) {
    console.error("compliance-bundle", e);
    return json({ error: "internal", detail: (e as Error).message }, 500);
  }
});
