// file-share-create: owner creates a shareable link (token) for a file asset.
// Optional password (hashed with SHA-256), expiry, and max_downloads.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { isSafeOwnedStorageObject } from "../_shared/file-ownership.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

interface Body {
  asset_id: string;
  permission?: "viewer" | "commenter" | "editor";
  password?: string | null;
  expires_at?: string | null; // ISO
  max_downloads?: number | null;
  watermark?: boolean;
}

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomToken(bytes = 24): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return btoa(String.fromCharCode(...arr)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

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

    const body = (await req.json().catch(() => ({}))) as Body;
    if (!body.asset_id) return json({ error: "asset_id required" }, 400);
    const permission = body.permission ?? "viewer";
    if (!["viewer", "commenter", "editor"].includes(permission)) {
      return json({ error: "invalid permission" }, 400);
    }
    if (body.max_downloads != null && (!Number.isInteger(body.max_downloads) || body.max_downloads < 1)) {
      return json({ error: "invalid max_downloads" }, 400);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: asset } = await admin
      .from("file_assets")
      .select("id, owner_id, status, bucket, storage_path")
      .eq("id", body.asset_id)
      .maybeSingle();
    if (!asset || asset.status === "deleted") return json({ error: "not found" }, 404);
    if (asset.owner_id !== userId) return json({ error: "forbidden" }, 403);
    if (!isSafeOwnedStorageObject(asset, userId)) return json({ error: "forbidden" }, 403);

    const shareToken = randomToken(24);
    const password_hash = body.password ? await sha256(body.password) : null;

    const { data: row, error } = await admin
      .from("file_shares")
      .insert({
        file_id: body.asset_id,
        token: shareToken,
        permission,
        password_hash,
        expires_at: body.expires_at ?? null,
        max_downloads: body.max_downloads ?? null,
        watermark: !!body.watermark,
        created_by: userId,
      })
      .select("id, token, permission, expires_at, max_downloads, watermark, created_at")
      .single();
    if (error) throw error;

    await admin.from("file_events").insert({
      file_id: body.asset_id,
      actor_id: userId,
      event_type: "share.created",
      payload: { share_id: row.id, permission },
    });

    return json({ share: row });
  } catch (err) {
    console.error("file-share-create error", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
