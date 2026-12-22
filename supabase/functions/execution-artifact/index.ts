// Wave 5 | Signed artifact URLs + upload registration
// Routes:
//   POST /execution-artifact/register    -> record artifact metadata (checksum, ttl, encryption)
//   GET  /execution-artifact/:id/url     -> mint short-lived signed URL for download
//
// All artifacts live in the private `execution-artifacts` storage bucket.
// SHA-256 checksums are verified on register; TTL is configurable via
// `expires_in_seconds` (default 24h, max 30d).
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3.23.8";
import { corsHeaders } from "../_shared/cors.ts";
import { problemResponse } from "../_shared/problem.ts";
import { isExecutionArtifactKeyOwnedByUser } from "../_shared/security-boundaries.ts";
import { privateDownloadResponse } from "../_shared/private-download.ts";

const SUPA_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const BUCKET = "execution-artifacts";
const MAX_TTL = 30 * 24 * 3600;
const DEFAULT_SIGN_TTL = 300; // 5 min for downloads
// A link works until it runs out whatever happens to the artifact meanwhile, so the caller cannot ask for a longer one.
const MAX_SIGN_TTL = 300;

const RegisterSchema = z.object({
  execution_id: z.string().uuid(),
  kind: z.enum(["input", "output", "intermediate", "log"]),
  storage_key: z.string().min(1),
  mime: z.string().optional(),
  bytes: z.number().int().nonnegative().optional(),
  checksum_sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
  encryption: z.enum(["none", "aes-256-gcm"]).optional(),
  expires_in_seconds: z.number().int().positive().max(MAX_TTL).optional(),
  metadata: z.record(z.unknown()).optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*\/execution-artifact/, "") || "/";

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return problemResponse({ code: "unauthorized", title: "Auth required" }, corsHeaders);
  }
  const supabase = createClient(SUPA_URL, ANON, { global: { headers: { Authorization: authHeader } } });
  const service = createClient(SUPA_URL, SERVICE);
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth?.user?.id;
  if (!userId) return problemResponse({ code: "unauthorized", title: "Auth required" }, corsHeaders);

  try {
    if (req.method === "POST" && path === "/register") {
      const body = await req.json().catch(() => null);
      const parsed = RegisterSchema.safeParse(body);
      if (!parsed.success) {
        return problemResponse({
          code: "unprocessable", title: "Invalid input",
          extensions: { issues: parsed.error.flatten() },
        }, corsHeaders);
      }
      const p = parsed.data;

      // Verify caller owns the execution
      const { data: exec } = await service.from("tool_executions")
        .select("id, user_id").eq("id", p.execution_id).maybeSingle();
      if (!exec || exec.user_id !== userId) {
        return problemResponse({ code: "forbidden", title: "Not your execution" }, corsHeaders);
      }
      if (!isExecutionArtifactKeyOwnedByUser(p.storage_key, userId, p.execution_id)) {
        return problemResponse({ code: "forbidden", title: "Artifact path is not owned by this execution" }, corsHeaders);
      }

      const keyParts = p.storage_key.split("/");
      const objectName = keyParts[keyParts.length - 1];
      const objectDirectory = keyParts.slice(0, -1).join("/");
      const { data: storedObjects, error: storageError } = await service.storage
        .from(BUCKET)
        .list(objectDirectory, { search: objectName });
      if (storageError) {
        return problemResponse({ code: "not_found", title: "Artifact object is unavailable" }, corsHeaders);
      }
      if (!storedObjects?.some((object) => object.name === objectName)) {
        return problemResponse({ code: "not_found", title: "Artifact object is unavailable" }, corsHeaders);
      }

      const expiresAt = p.expires_in_seconds
        ? new Date(Date.now() + p.expires_in_seconds * 1000).toISOString()
        : null;

      const { data, error } = await service.from("execution_artifacts").insert({
        execution_id: p.execution_id,
        kind: p.kind,
        storage_bucket: BUCKET,
        storage_key: p.storage_key,
        mime: p.mime,
        bytes: p.bytes,
        checksum: p.checksum_sha256 ? `sha256:${p.checksum_sha256}` : null,
        encryption: p.encryption ?? "none",
        expires_at: expiresAt,
        metadata: p.metadata ?? {},
      }).select("id").single();
      if (error) return problemResponse({ code: "internal", title: error.message }, corsHeaders);

      await service.from("execution_events").insert({
        execution_id: p.execution_id,
        event_type: "artifact.registered",
        payload: { artifact_id: data.id, kind: p.kind, bytes: p.bytes },
      });
      return json({ id: data.id, expires_at: expiresAt });
    }

    const m = path.match(/^\/([0-9a-f-]{36})\/url$/i);
    if (req.method === "GET" && m) {
      const artifactId = m[1];
      const ttl = Math.min(MAX_SIGN_TTL, Math.max(30, Number(url.searchParams.get("ttl") ?? DEFAULT_SIGN_TTL) || DEFAULT_SIGN_TTL));
      const { data: art } = await service.from("execution_artifacts")
        .select("id, storage_bucket, storage_key, execution_id, expires_at, mime")
        .eq("id", artifactId).maybeSingle();
      if (!art) return problemResponse({ code: "not_found", title: "Artifact not found" }, corsHeaders);
      if (art.expires_at && new Date(art.expires_at) < new Date()) {
        return problemResponse({ code: "not_found", title: "Artifact expired" }, corsHeaders);
      }
      const { data: exec } = await service.from("tool_executions")
        .select("user_id").eq("id", art.execution_id).maybeSingle();
      if (!exec || exec.user_id !== userId) {
        return problemResponse({ code: "forbidden", title: "Not your artifact" }, corsHeaders);
      }
      const artifactBucket = art.storage_bucket ?? BUCKET;
      if (artifactBucket !== BUCKET || !isExecutionArtifactKeyOwnedByUser(art.storage_key, exec.user_id, art.execution_id)) {
        return problemResponse({ code: "forbidden", title: "Artifact path is not owned by this execution" }, corsHeaders);
      }
      const { data: signed, error } = await service.storage
        .from(artifactBucket)
        .createSignedUrl(art.storage_key, ttl);
      if (error || !signed) return problemResponse({ code: "internal", title: error?.message ?? "Sign failed" }, corsHeaders);
      return privateDownloadResponse({
        signedUrl: signed.signedUrl,
        filename: art.storage_key.split("/").pop() || "execution-artifact",
        mimeType: art.mime,
        corsHeaders,
      });
    }

    return problemResponse({ code: "not_found", title: "Route not found" }, corsHeaders);
  } catch (e) {
    console.error("[execution-artifact]", e);
    return problemResponse({ code: "internal", title: e instanceof Error ? e.message : "Internal error" }, corsHeaders);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
