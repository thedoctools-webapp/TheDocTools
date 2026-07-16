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

    const { session_id, checksum_sha256 = null, folder_id = null } = await req.json();
    if (!session_id) return json({ error: "session_id required" }, 400);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    const { data: session, error: sErr } = await admin
      .from("file_upload_sessions")
      .select("*")
      .eq("id", session_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (sErr) throw sErr;
    if (!session) return json({ error: "session not found" }, 404);
    if (session.status === "completed") return json({ error: "already completed" }, 409);

    // Verify the object exists in storage
    const dir = session.target_path.split("/").slice(0, -1).join("/");
    const base = session.target_path.split("/").pop();
    const { data: head, error: headErr } = await admin.storage
      .from(session.target_bucket)
      .list(dir, { search: base });
    if (headErr) throw headErr;
    if (!head?.find((o) => o.name === base)) return json({ error: "upload not found in storage" }, 400);

    const ext = (session.original_name.includes(".") ? session.original_name.split(".").pop() : "") || null;

    // Create file_asset
    const { data: asset, error: aErr } = await admin
      .from("file_assets")
      .insert({
        owner_id: userId,
        folder_id,
        bucket: session.target_bucket,
        storage_path: session.target_path,
        original_name: session.original_name,
        display_name: session.original_name,
        mime_type: session.mime_type,
        extension: ext,
        size_bytes: session.total_bytes,
        sha256: checksum_sha256,
        status: "active",
        virus_scan_status: "pending",
      })
      .select("*")
      .single();
    if (aErr) throw aErr;

    // Create initial version
    const { data: version, error: vErr } = await admin
      .from("file_versions")
      .insert({
        file_id: asset.id,
        version_no: 1,
        storage_path: session.target_path,
        size_bytes: session.total_bytes,
        sha256: checksum_sha256,
        mime_type: session.mime_type,
        is_current: true,
        created_by: userId,
      })
      .select("id")
      .single();
    if (vErr) throw vErr;

    await admin.from("file_assets").update({ current_version_id: version.id }).eq("id", asset.id);

    // Update quota
    const { data: q } = await admin
      .from("file_quota_usage")
      .select("bytes_used, files_count, bytes_limit")
      .eq("owner_id", userId)
      .maybeSingle();
    const currentBytes = Number(q?.bytes_used ?? 0);
    const currentCount = Number(q?.files_count ?? 0);
    await admin.from("file_quota_usage").upsert(
      {
        owner_id: userId,
        bytes_used: currentBytes + Number(session.total_bytes),
        files_count: currentCount + 1,
        bytes_limit: Number(q?.bytes_limit ?? 5 * 1024 * 1024 * 1024),
      },
      { onConflict: "owner_id" },
    );

    // Mark session completed
    await admin
      .from("file_upload_sessions")
      .update({ status: "completed", uploaded_bytes: session.total_bytes })
      .eq("id", session_id);

    // Emit event
    await admin.from("file_events").insert({
      file_id: asset.id,
      actor_id: userId,
      event_type: "file.uploaded",
      payload: { bucket: session.target_bucket, size_bytes: session.total_bytes },
    });

    return json({ asset: { ...asset, current_version_id: version.id }, version_id: version.id });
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
