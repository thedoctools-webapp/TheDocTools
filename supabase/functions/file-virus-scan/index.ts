// Admin-triggered virus rescan. Marks the asset as pending, optionally posts a
// signed URL to a configured CLAMAV_WEBHOOK_URL for async scanning, and logs
// a file_events row. Real scanners POST back via a separate webhook to update
// virus_scan_status; this endpoint is the manual "kick" for admins.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { isSafeOwnedStorageObject } from "../_shared/file-ownership.ts";
import { hasVerifiedAdminSession } from "../_shared/security-boundaries.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const CLAMAV_WEBHOOK_URL = Deno.env.get("CLAMAV_WEBHOOK_URL");
const CLAMAV_WEBHOOK_SECRET = Deno.env.get("CLAMAV_WEBHOOK_SECRET");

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

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const [{ data: isAdmin }, { data: isMod }] = await Promise.all([
      admin.rpc("has_role", { _user_id: userId, _role: "admin" }),
      admin.rpc("has_role", { _user_id: userId, _role: "moderator" }),
    ]);
    if (!hasVerifiedAdminSession(Boolean(isAdmin || isMod), authHeader)) {
      return json({ error: "forbidden" }, 403);
    }

    const body = (await req.json().catch(() => ({}))) as { asset_id?: string; action?: string };
    if (!body.asset_id) return json({ error: "asset_id required" }, 400);

    const { data: asset, error: aErr } = await admin
      .from("file_assets")
      .select("id, owner_id, bucket, storage_path, mime_type, size_bytes, status")
      .eq("id", body.asset_id)
      .maybeSingle();
    if (aErr) throw aErr;
    if (!asset) return json({ error: "not found" }, 404);
    // Only hand the scanner a link to a path inside the file owner's own folder.
    if (typeof asset.owner_id !== "string" || !isSafeOwnedStorageObject(asset, asset.owner_id)) {
      return json({ error: "not found" }, 404);
    }

    // Mark pending
    await admin
      .from("file_assets")
      .update({ virus_scan_status: "pending" })
      .eq("id", body.asset_id);

    let dispatchedTo: string | null = null;
    if (CLAMAV_WEBHOOK_URL) {
      const { data: signed } = await admin.storage
        .from(asset.bucket)
        .createSignedUrl(asset.storage_path, 900);
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (CLAMAV_WEBHOOK_SECRET) headers["X-Scan-Secret"] = CLAMAV_WEBHOOK_SECRET;
      try {
        await fetch(CLAMAV_WEBHOOK_URL, {
          method: "POST",
          headers,
          body: JSON.stringify({
            asset_id: asset.id,
            url: signed?.signedUrl,
            mime: asset.mime_type,
            size: asset.size_bytes,
            callback: `${SUPABASE_URL}/functions/v1/file-virus-scan-callback`,
          }),
        });
        dispatchedTo = "clamav_webhook";
      } catch (err) {
        console.error("scan_dispatch_failed", err);
      }
    }

    await admin.from("file_events").insert({
      file_id: body.asset_id,
      actor_id: userId,
      event_type: "file.rescan_requested",
      payload: { dispatched_to: dispatchedTo },
    });

    return json({ status: "pending", dispatched_to: dispatchedTo });
  } catch (err) {
    console.error("file-virus-scan error", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
