// File Download: verifies access and streams the file directly. No reusable
// storage address is exposed, so withdrawing permission blocks later requests.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { isGrantCurrent, isSafeOwnedStorageObject } from "../_shared/file-ownership.ts";
import { privateDownloadResponse } from "../_shared/private-download.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const LINK_SECONDS = 15;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: claimsErr } = await userClient.auth.getClaims(token);
    if (claimsErr || !claims?.claims) return json({ error: "Unauthorized" }, 401);
    const userId = claims.claims.sub as string;

    const url = new URL(req.url);
    const assetId = url.searchParams.get("asset_id") ?? (await req.json().catch(() => ({}))).asset_id;
    if (!assetId) return json({ error: "asset_id required" }, 400);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: asset, error } = await admin
      .from("file_assets")
      .select("id, owner_id, bucket, storage_path, display_name, original_name, mime_type, status, deleted_at, virus_scan_status")
      .eq("id", assetId)
      .maybeSingle();
    if (error) throw error;
    if (!asset || asset.status === "deleted" || asset.deleted_at) return json({ error: "not found" }, 404);
    if (typeof asset.owner_id !== "string" || !isSafeOwnedStorageObject(asset, asset.owner_id)) {
      return json({ error: "not found" }, 404);
    }

    let allowed = asset.owner_id === userId;
    if (!allowed) {
      const { data: perm } = await admin
        .from("file_permissions")
        .select("id, expires_at")
        .eq("file_id", assetId)
        .eq("principal_type", "user")
        .eq("principal_id", userId)
        .limit(50);
      allowed = (perm ?? []).some((grant) => isGrantCurrent(grant.expires_at, Date.now()));
    }
    if (!allowed) return json({ error: "forbidden" }, 403);
    if (asset.virus_scan_status === "infected" || asset.status === "quarantined") {
      return json({ error: "file quarantined" }, 423);
    }

    const { data: signed, error: signErr } = await admin.storage
      .from(asset.bucket)
      .createSignedUrl(asset.storage_path, LINK_SECONDS, { download: asset.display_name });
    if (signErr) throw signErr;
    const download = await privateDownloadResponse({
      signedUrl: signed.signedUrl,
      filename: asset.display_name || asset.original_name,
      mimeType: asset.mime_type,
      corsHeaders,
    });

    await admin.from("file_events").insert({
      file_id: assetId,
      actor_id: userId,
      event_type: "file.downloaded",
      payload: {},
    });
    await admin
      .from("file_assets")
      .update({ last_accessed_at: new Date().toISOString() })
      .eq("id", assetId);

    return download;
  } catch (err) {
    console.error("file-download error", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
