// File Lifecycle Tick: applies retention rules; purges expired temp uploads and hard-deletes soft-deleted files past TTL.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { requirePlatformAdminRequest } from "../_shared/authz.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authDenied = await requirePlatformAdminRequest(req);
  if (authDenied) return authDenied;
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const summary = { expired_sessions: 0, hard_deleted: 0, temp_purged: 0, errors: [] as string[] };

  try {
    // 1) Expire pending upload sessions
    const { data: expiredSessions } = await admin
      .from("file_upload_sessions")
      .update({ status: "expired" })
      .eq("status", "pending")
      .lt("expires_at", new Date().toISOString())
      .select("id");
    summary.expired_sessions = expiredSessions?.length ?? 0;

    // 2) Load lifecycle rules
    const { data: rules } = await admin
      .from("file_lifecycle_rules")
      .select("*")
      .eq("is_active", true);

    for (const rule of rules ?? []) {
      try {
        const cutoff = new Date(Date.now() - Number(rule.after_days) * 86400_000).toISOString();
        const match = (rule.match ?? {}) as { bucket?: string };

        if (rule.action === "purge_temp") {
          const { data: victims } = await admin
            .from("file_assets")
            .select("id, bucket, storage_path")
            .eq("bucket", match.bucket ?? "temp-uploads")
            .lt("created_at", cutoff)
            .limit(500);
          for (const v of victims ?? []) {
            await admin.storage.from(v.bucket).remove([v.storage_path]);
            await admin.from("file_assets").delete().eq("id", v.id);
            summary.temp_purged++;
          }
        } else if (rule.action === "hard_delete_soft_deleted") {
          const { data: victims } = await admin
            .from("file_assets")
            .select("id, owner_id, bucket, storage_path, size_bytes")
            .eq("status", "deleted")
            .lt("deleted_at", cutoff)
            .limit(500);
          for (const v of victims ?? []) {
            await admin.storage.from(v.bucket).remove([v.storage_path]);
            await admin.from("file_assets").delete().eq("id", v.id);
            const { data: q } = await admin
              .from("file_quota_usage")
              .select("bytes_used, files_count, bytes_limit")
              .eq("owner_id", v.owner_id)
              .maybeSingle();
            const currentBytes = Number(q?.bytes_used ?? 0);
            const currentCount = Number(q?.files_count ?? 0);
            await admin.from("file_quota_usage").upsert(
              {
                owner_id: v.owner_id,
                bytes_used: Math.max(0, currentBytes - Number(v.size_bytes ?? 0)),
                files_count: Math.max(0, currentCount - 1),
                bytes_limit: Number(q?.bytes_limit ?? 5 * 1024 * 1024 * 1024),
              },
              { onConflict: "owner_id" },
            );
            summary.hard_deleted++;
          }
        }
      } catch (e) {
        summary.errors.push(`rule ${rule.id}: ${(e as Error).message}`);
      }
    }

    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("file-lifecycle-tick error", err);
    return new Response(JSON.stringify({ error: (err as Error).message, summary }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
