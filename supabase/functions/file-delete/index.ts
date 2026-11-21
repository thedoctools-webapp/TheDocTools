// File Delete: soft-delete a file asset (owner only). Storage object is removed by lifecycle worker.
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
    const { data: claims, error: claimsErr } = await userClient.auth.getClaims(token);
    if (claimsErr || !claims?.claims) return json({ error: "Unauthorized" }, 401);
    const userId = claims.claims.sub as string;

    const { asset_id, hard = false } = await req.json();
    if (!asset_id) return json({ error: "asset_id required" }, 400);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: asset, error } = await admin
      .from("file_assets")
      .select("id, owner_id, bucket, storage_path, size_bytes, status, deleted_at")
      .eq("id", asset_id)
      .maybeSingle();
    if (error) throw error;
    if (!asset) return json({ error: "not found" }, 404);
    if (!isSafeOwnedStorageObject(asset, userId)) return json({ error: "forbidden" }, 403);

    if (hard) {
      await admin.storage.from(asset.bucket).remove([asset.storage_path]);
      await admin.from("file_assets").delete().eq("id", asset_id);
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
          bytes_used: Math.max(0, currentBytes - Number(asset.size_bytes ?? 0)),
          files_count: Math.max(0, currentCount - 1),
          bytes_limit: Number(q?.bytes_limit ?? 5 * 1024 * 1024 * 1024),
        },
        { onConflict: "owner_id" },
      );
    } else if (asset.status !== "deleted") {
      await admin
        .from("file_assets")
        .update({ status: "deleted", deleted_at: new Date().toISOString() })
        .eq("id", asset_id);
    }

    await admin.from("file_events").insert({
      file_id: asset_id,
      actor_id: userId,
      event_type: hard ? "file.hard_deleted" : "file.deleted",
      payload: {},
    });

    return json({ ok: true, hard });
  } catch (err) {
    console.error("file-delete error", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
