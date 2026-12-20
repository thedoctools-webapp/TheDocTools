// File Upload Complete: finalizes an upload session, creates file_asset + version, updates quota.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { isOwnedByUser, uploadedObjectProblem } from "../_shared/security-boundaries.ts";
import { isSafeOwnedStorageObject } from "../_shared/file-ownership.ts";
import { allowedUploadType, SIGNATURE_BYTES, uploadSignatureMatches } from "../_shared/upload-types.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const MAX_BYTES = 100 * 1024 * 1024; // matches the storage size limit of the upload buckets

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

    const { session_id, checksum_sha256 = null, folder_id = null, file_id: existingFileId = null, comment = null } = await req.json();
    if (!session_id) return json({ error: "session_id required" }, 400);
    const selectedFolderId = folder_id === "" ? null : folder_id;
    if (!existingFileId && selectedFolderId !== null) {
      if (typeof selectedFolderId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(selectedFolderId)) {
        return json({ error: "Invalid folder_id" }, 400);
      }
    }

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
    // The session's target must be the caller's own upload path in an allowed
    // bucket; nothing is read, removed or recorded for any other path.
    if (!isSafeOwnedStorageObject(
      { owner_id: session.user_id, bucket: session.target_bucket, storage_path: session.target_path },
      userId,
    )) return json({ error: "forbidden" }, 403);

    if (!existingFileId && selectedFolderId !== null) {
      const { data: folder, error: folderError } = await admin
        .from("file_folders")
        .select("id, owner_id")
        .eq("id", selectedFolderId)
        .maybeSingle();
      if (folderError) throw folderError;
      if (!folder || !isOwnedByUser(folder.owner_id, userId)) return json({ error: "folder not found" }, 404);
    }

    // Verify the object exists in storage
    const dir = session.target_path.split("/").slice(0, -1).join("/");
    const base = session.target_path.split("/").pop();
    const { data: head, error: headErr } = await admin.storage
      .from(session.target_bucket)
      .list(dir, { search: base });
    if (headErr) throw headErr;
    const stored = head?.find((o) => o.name === base);
    if (!stored) return json({ error: "upload not found in storage" }, 400);

    // The upload link cannot limit what is sent through it, so the stored file
    // is measured here. A file larger than declared (or than the ceiling) is
    // removed and refused, and the measured size is what gets recorded.
    const storedMeta = (stored.metadata ?? {}) as { size?: unknown; mimetype?: unknown };
    const actualBytes = typeof storedMeta.size === "number" ? storedMeta.size : null;
    const sizeProblem = uploadedObjectProblem(Number(session.total_bytes), actualBytes, MAX_BYTES);
    if (sizeProblem) {
      await admin.storage.from(session.target_bucket).remove([session.target_path]);
      await admin.from("file_upload_sessions").update({ status: "failed" }).eq("id", session_id);
      return json({ error: "upload_rejected", reason: sizeProblem }, 413);
    }
    session.total_bytes = actualBytes;

    // The stored file must be an allowed type, stored under that type's one
    // content type, and start like that kind of file. Otherwise it is removed.
    const allowedType = allowedUploadType(session.original_name);
    let typeProblem: string | null = null;
    if (!allowedType) typeProblem = "file_type_not_allowed";
    else if (storedMeta.mimetype !== allowedType.mime) typeProblem = "content_type_mismatch";
    else {
      const head = await readStoredHead(admin, session.target_bucket, session.target_path);
      if (!head || !uploadSignatureMatches(session.original_name, head)) typeProblem = "content_does_not_match_type";
    }
    if (typeProblem) {
      await admin.storage.from(session.target_bucket).remove([session.target_path]);
      await admin.from("file_upload_sessions").update({ status: "failed" }).eq("id", session_id);
      return json({ error: "upload_rejected", reason: typeProblem }, 415);
    }
    session.mime_type = allowedType!.mime;

    const ext = (session.original_name.includes(".") ? session.original_name.split(".").pop() : "") || null;

    let asset: Record<string, unknown> | null = null;
    let versionId: string;
    let isNewVersion = false;

    if (existingFileId) {
      // New version of an existing asset
      const { data: existing, error: exErr } = await admin
        .from("file_assets")
        .select("*")
        .eq("id", existingFileId)
        .eq("owner_id", userId)
        .maybeSingle();
      if (exErr) throw exErr;
      if (!existing) return json({ error: "asset not found" }, 404);

      const { data: maxRow } = await admin
        .from("file_versions")
        .select("version_no")
        .eq("file_id", existingFileId)
        .order("version_no", { ascending: false })
        .limit(1)
        .maybeSingle();
      const nextNo = Number(maxRow?.version_no ?? 0) + 1;

      await admin.from("file_versions").update({ is_current: false }).eq("file_id", existingFileId);

      const { data: version, error: vErr } = await admin
        .from("file_versions")
        .insert({
          file_id: existingFileId,
          version_no: nextNo,
          storage_path: session.target_path,
          size_bytes: session.total_bytes,
          sha256: checksum_sha256,
          mime_type: session.mime_type,
          comment,
          is_current: true,
          created_by: userId,
        })
        .select("id")
        .single();
      if (vErr) throw vErr;
      versionId = version.id;
      isNewVersion = true;

      const { data: updated } = await admin
        .from("file_assets")
        .update({
          current_version_id: versionId,
          storage_path: session.target_path,
          size_bytes: session.total_bytes,
          sha256: checksum_sha256,
          mime_type: session.mime_type,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingFileId)
        .select("*")
        .single();
      asset = updated as Record<string, unknown>;
    } else {
      // Create file_asset
      const { data: created, error: aErr } = await admin
        .from("file_assets")
        .insert({
          owner_id: userId,
          folder_id: selectedFolderId,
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
      asset = created as Record<string, unknown>;

      const { data: version, error: vErr } = await admin
        .from("file_versions")
        .insert({
          file_id: asset.id as string,
          version_no: 1,
          storage_path: session.target_path,
          size_bytes: session.total_bytes,
          sha256: checksum_sha256,
          mime_type: session.mime_type,
          comment,
          is_current: true,
          created_by: userId,
        })
        .select("id")
        .single();
      if (vErr) throw vErr;
      versionId = version.id;

      await admin.from("file_assets").update({ current_version_id: versionId }).eq("id", asset.id as string);
    }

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
        files_count: isNewVersion ? currentCount : currentCount + 1,
        bytes_limit: Number(q?.bytes_limit ?? 5 * 1024 * 1024 * 1024),
      },
      { onConflict: "owner_id" },
    );

    await admin
      .from("file_upload_sessions")
      .update({ status: "completed", uploaded_bytes: session.total_bytes })
      .eq("id", session_id);

    await admin.from("file_events").insert({
      file_id: asset!.id as string,
      actor_id: userId,
      event_type: isNewVersion ? "file.version.created" : "file.uploaded",
      payload: { bucket: session.target_bucket, size_bytes: session.total_bytes, version_id: versionId },
    });

    return json({ asset: { ...asset, current_version_id: versionId }, version_id: versionId });
  } catch (err) {
    console.error("file-upload-complete error", err);
    return json({ error: (err as Error).message }, 500);
  }
});

/** First bytes of a stored object, read through a 30-second link to our own storage. */
async function readStoredHead(
  // deno-lint-ignore no-explicit-any
  admin: { storage: { from(bucket: string): any } },
  bucket: string,
  path: string,
): Promise<Uint8Array | null> {
  const { data, error } = await admin.storage.from(bucket).createSignedUrl(path, 30);
  if (error || !data?.signedUrl) return null;
  const res = await fetch(data.signedUrl, { headers: { Range: `bytes=0-${SIGNATURE_BYTES - 1}` } });
  if (!res.ok || !res.body) return null;
  // Read only the first chunk, in case the range is not honoured.
  const reader = res.body.getReader();
  const { value } = await reader.read();
  await reader.cancel().catch(() => {});
  return value ? value.slice(0, SIGNATURE_BYTES) : new Uint8Array();
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
