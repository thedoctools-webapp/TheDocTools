// Restore a previous file version as the current version.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { isSafeOwnedStorageObject } from "../_shared/file-ownership.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: cErr } = await userClient.auth.getClaims(token);
    if (cErr || !claims?.claims) return json({ error: "Unauthorized" }, 401);
    const userId = claims.claims.sub as string;

    const { version_id } = await req.json();
    if (!version_id) return json({ error: "version_id required" }, 400);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    const { data: version, error: vErr } = await admin
      .from("file_versions")
      .select("id, file_id, storage_path, size_bytes, sha256, mime_type")
      .eq("id", version_id)
      .maybeSingle();
    if (vErr) throw vErr;
    if (!version) return json({ error: "version not found" }, 404);

    const { data: asset, error: aErr } = await admin
      .from("file_assets")
      .select("id, owner_id, bucket")
      .eq("id", version.file_id)
      .maybeSingle();
    if (aErr) throw aErr;
    if (!asset || asset.owner_id !== userId) return json({ error: "forbidden" }, 403);
    // The version's stored path must sit in the caller's own folder: a version row
    // is data, and a path pointing elsewhere would let the owner share someone else's file.
    if (!isSafeOwnedStorageObject(
      { owner_id: asset.owner_id, bucket: asset.bucket, storage_path: version.storage_path },
      userId,
    )) return json({ error: "forbidden" }, 403);

    // Flip is_current flags
    await admin.from("file_versions").update({ is_current: false }).eq("file_id", asset.id);
    await admin.from("file_versions").update({ is_current: true }).eq("id", version_id);

    // Point the asset at the restored version
    await admin
      .from("file_assets")
      .update({
        current_version_id: version_id,
        storage_path: version.storage_path,
        size_bytes: version.size_bytes,
        sha256: version.sha256,
        mime_type: version.mime_type,
        updated_at: new Date().toISOString(),
      })
      .eq("id", asset.id);

    await admin.from("file_events").insert({
      file_id: asset.id,
      actor_id: userId,
      event_type: "file.version.restored",
      payload: { version_id },
    });

    return json({ ok: true, version_id, asset_id: asset.id });
  } catch (err) {
    console.error("file-version-restore error", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
