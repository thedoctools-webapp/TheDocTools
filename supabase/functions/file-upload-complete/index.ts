// File Upload Complete: finalizes an upload session, creates file_asset + version, updates quota.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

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
    const { data: claims, error: claimsErr } = await userClient.auth.getClaims(token);
    if (claimsErr || !claims?.claims) return json({ error: "Unauthorized" }, 401);
    const userId = claims.claims.sub as string;

    const { session_id, checksum_sha256 = null } = await req.json();
    if (!session_id) return json({ error: "session_id required" }, 400);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    const { data: session, error: sErr } = await admin
      .from("file_upload_sessions")
      .select("*")
      .eq("id", session_id)
      .eq("owner_id", userId)
      .maybeSingle();
    if (sErr) throw sErr;
    if (!session) return json({ error: "session not found" }, 404);
    if (session.status === "completed") return json({ error: "already completed" }, 409);

    // Verify the object exists in storage
    const { data: head, error: headErr } = await admin.storage
      .from(session.bucket)
      .list(session.storage_path.split("/").slice(0, -1).join("/"), {
        search: session.storage_path.split("/").pop(),
      });
    if (headErr) throw headErr;
    const objectMeta = head?.find((o) => o.name === session.storage_path.split("/").pop());
    if (!objectMeta) return json({ error: "upload not found in storage" }, 400);

    // Create file_asset
    const { data: asset, error: aErr } = await admin
      .from("file_assets")
      .insert({
        owner_id: userId,
        folder_id: session.folder_id,
        bucket: session.bucket,
        storage_path: session.storage_path,
        filename: session.filename,
        content_type: session.content_type,
        size_bytes: session.size_bytes,
        checksum_sha256: checksum_sha256 ?? session.checksum_sha256,
        scan_status: "pending",
      })
      .select("id")
      .single();
    if (aErr) throw aErr;

    // Create initial version
    await admin.from("file_versions").insert({
      asset_id: asset.id,
      version: 1,
      storage_path: session.storage_path,
      size_bytes: session.size_bytes,
      checksum_sha256: checksum_sha256 ?? session.checksum_sha256,
      created_by: userId,
    });

    // Update quota (upsert)
    await admin.rpc("increment_file_quota", {
      p_owner_id: userId,
      p_delta_bytes: session.size_bytes,
    }).then(async (r) => {
      // Fallback: raw upsert if RPC missing
      if (r.error) {
        const { data: q } = await admin
          .from("file_quota_usage")
          .select("used_bytes")
          .eq("owner_id", userId)
          .maybeSingle();
        const current = Number(q?.used_bytes ?? 0);
        await admin
          .from("file_quota_usage")
          .upsert({ owner_id: userId, used_bytes: current + session.size_bytes }, { onConflict: "owner_id" });
      }
    });

    // Mark session completed
    await admin
      .from("file_upload_sessions")
      .update({ status: "completed", completed_at: new Date().toISOString(), asset_id: asset.id })
      .eq("id", session_id);

    // Emit event
    await admin.from("file_events").insert({
      asset_id: asset.id,
      actor_id: userId,
      event_type: "file.uploaded",
      payload: { bucket: session.bucket, size_bytes: session.size_bytes },
    });

    return json({ asset_id: asset.id, status: "completed" });
  } catch (err) {
    console.error("file-upload-complete error", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
