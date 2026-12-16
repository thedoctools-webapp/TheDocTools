// File Upload Init: creates an upload session and returns a signed upload URL.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { allowedUploadType } from "../_shared/upload-types.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

const ALLOWED_BUCKETS = new Set(["user-files", "tool-outputs", "temp-uploads"]);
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

    const body = await req.json().catch(() => ({}));
    const {
      bucket = "user-files",
      filename,
      content_type = "application/octet-stream",
      size_bytes,
    } = body ?? {};

    if (!filename || typeof filename !== "string") return json({ error: "filename required" }, 400);
    if (typeof content_type !== "string" || !/^[\w.+-]{1,100}\/[\w.+-]{1,100}$/.test(content_type)) {
      return json({ error: "invalid content_type" }, 400);
    }
    // Only listed document and image types are stored, each under its one
    // content type; the browser's own label for the file is not trusted.
    const allowedType = allowedUploadType(filename);
    if (!allowedType) return json({ error: "file_type_not_allowed" }, 415);
    if (!ALLOWED_BUCKETS.has(bucket)) return json({ error: "invalid bucket" }, 400);
    if (typeof size_bytes !== "number" || size_bytes <= 0) return json({ error: "size_bytes required" }, 400);
    if (size_bytes > MAX_BYTES) return json({ error: "file too large", max: MAX_BYTES }, 413);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Quota check
    const { data: quota } = await admin
      .from("file_quota_usage")
      .select("bytes_used, bytes_limit")
      .eq("owner_id", userId)
      .maybeSingle();
    const used = Number(quota?.bytes_used ?? 0);
    const limit = Number(quota?.bytes_limit ?? 5 * 1024 * 1024 * 1024); // default 5GB
    if (used + size_bytes > limit) {
      return json({ error: "quota_exceeded", used, limit }, 402);
    }

    const safeName = filename.replace(/[^\w.\-]+/g, "_").slice(0, 200);
    const uuid = crypto.randomUUID();
    const storage_path = `${userId}/${uuid}/${safeName}`;

    // Create session
    const { data: session, error: sessErr } = await admin
      .from("file_upload_sessions")
      .insert({
        user_id: userId,
        target_bucket: bucket,
        target_path: storage_path,
        original_name: safeName,
        mime_type: allowedType.mime,
        total_bytes: size_bytes,
        status: "pending",
        expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      })
      .select("id")
      .single();
    if (sessErr) throw sessErr;

    // Create signed upload URL
    const { data: signed, error: signErr } = await admin.storage
      .from(bucket)
      .createSignedUploadUrl(storage_path);
    if (signErr) throw signErr;

    return json({
      session_id: session.id,
      bucket,
      storage_path,
      upload_url: signed.signedUrl,
      content_type: allowedType.mime,
      token: signed.token,
      expires_in: 3600,
    });
  } catch (err) {
    console.error("file-upload-init error", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
