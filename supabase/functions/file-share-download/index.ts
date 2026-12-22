// file-share-download: public endpoint. Validates a share token and streams
// the file directly. Supports optional password, expiry, and max_downloads.
// Does NOT require JWT (verify_jwt = false).
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { isSafeOwnedStorageObject } from "../_shared/file-ownership.ts";
import { readJsonCapped } from "../_shared/body-limit.ts";
import { enforceVisitorLimit, rateLimit, tooManyRequests } from "../_shared/rate-limit.ts";
import { SHARE_PASSWORD_LIMIT } from "../_shared/rate-limit-policy.ts";
import { privateDownloadResponse } from "../_shared/private-download.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LINK_SECONDS = 15;

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = new URL(req.url);
    let body: Record<string, unknown> = {};
    if (req.method === "POST") {
      const read = await readJsonCapped(req, 4_096);
      if (!read.ok && read.reason === "too_large") return json({ error: "payload too large" }, 413);
      if (read.ok && read.value && typeof read.value === "object" && !Array.isArray(read.value)) {
        body = read.value as Record<string, unknown>;
      }
    }
    const limited = await enforceVisitorLimit(req, "file-share-download", corsHeaders);
    if (limited) return limited;
    const token = (body.token as string | undefined) ?? url.searchParams.get("token") ?? "";
    const password = (body.password as string | undefined) ?? url.searchParams.get("password") ?? "";
    const mode = (body.mode as string | undefined) ?? url.searchParams.get("mode");
    const infoOnly = mode === "info";
    if (typeof token !== "string" || typeof password !== "string" || token.length > 200 || password.length > 200) {
      return json({ error: "invalid request" }, 400);
    }
    if (!token) return json({ error: "token required" }, 400);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: share } = await admin
      .from("file_shares")
      .select("id, file_id, permission, password_hash, expires_at, max_downloads, download_count, revoked_at")
      .eq("token", token)
      .maybeSingle();
    if (!share) return json({ error: "invalid token" }, 404);
    if (share.revoked_at) return json({ error: "revoked" }, 410);
    if (share.expires_at && new Date(share.expires_at).getTime() < Date.now()) {
      return json({ error: "expired" }, 410);
    }
    if (share.max_downloads != null && share.download_count >= share.max_downloads) {
      return json({ error: "download limit reached" }, 410);
    }
    if (share.password_hash) {
      if (!password) return json({ error: "password required", password_required: true }, 401);
      const mayGuess = await rateLimit(
        `share-password:${share.id}`, SHARE_PASSWORD_LIMIT.limit, SHARE_PASSWORD_LIMIT.windowSeconds,
      );
      if (!mayGuess) return tooManyRequests(SHARE_PASSWORD_LIMIT.windowSeconds, corsHeaders);
      const provided = await sha256(password);
      if (provided !== share.password_hash) return json({ error: "invalid password" }, 401);
    }

    const { data: asset } = await admin
      .from("file_assets")
      .select("owner_id, bucket, storage_path, display_name, original_name, status, virus_scan_status, size_bytes, mime_type")
      .eq("id", share.file_id)
      .maybeSingle();
    if (!asset || asset.status === "deleted") return json({ error: "not found" }, 404);
    if (typeof asset.owner_id !== "string" || !isSafeOwnedStorageObject(asset, asset.owner_id)) {
      return json({ error: "not found" }, 404);
    }
    if (asset.virus_scan_status === "infected" || asset.status === "quarantined") {
      return json({ error: "file quarantined" }, 423);
    }

    const filename = asset.display_name || asset.original_name;
    if (infoOnly) {
      return json({ ready: true, filename, size_bytes: asset.size_bytes, mime_type: asset.mime_type });
    }

    // The signed storage address is used only inside this handler. A visitor
    // receives bytes, never a link that can be saved and reused after revocation.
    const { data: signed, error: signErr } = await admin.storage
      .from(asset.bucket)
      .createSignedUrl(asset.storage_path, LINK_SECONDS, { download: filename });
    if (signErr) throw signErr;
    const download = await privateDownloadResponse({
      signedUrl: signed.signedUrl,
      filename,
      mimeType: asset.mime_type,
      corsHeaders,
    });

    // Count only while the share is still live and at the count just read. Two
    // requests cannot both take the last download, and a revoked share fails.
    const { data: counted, error: countErr } = await admin
      .from("file_shares")
      .update({ download_count: share.download_count + 1 })
      .eq("id", share.id)
      .eq("download_count", share.download_count)
      .is("revoked_at", null)
      .select("id");
    if (countErr) throw countErr;
    if (!counted || counted.length === 0) {
      await download.body?.cancel();
      return json({ error: "try again" }, 409);
    }

    await admin.from("file_events").insert({
      file_id: share.file_id,
      actor_id: null,
      event_type: "share.downloaded",
      payload: { share_id: share.id },
    });

    return download;
  } catch (err) {
    console.error("file-share-download error", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
