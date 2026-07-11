// Wave 3 | Caller resolution extracted from rest-v1/index.ts.
// A caller is an anonymous IP, a JWT-authenticated user, or an API key.

import { admin, getAuthUserId } from "../service.ts";
import { ipFromRequest } from "../rate-limit.ts";

export type CallerKind = "anon" | "user" | "api_key";

export type Caller = {
  kind: CallerKind;
  userId: string | null;
  apiKeyId?: string;
  scopes?: string[];
  rateLimit: number;
  bucketKey: string;
};

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function resolveCaller(req: Request): Promise<Caller> {
  const ip = ipFromRequest(req);
  const auth = req.headers.get("Authorization") ?? "";
  const raw = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";

  // Raw API key path (opaque, non-JWT — no dots)
  if (raw && !raw.includes(".")) {
    const keyHash = await sha256(raw);
    const { data: key } = await admin
      .from("api_keys")
      .select("id, user_id, scopes, rate_limit_per_min, revoked_at, expires_at")
      .eq("key_hash", keyHash)
      .maybeSingle();
    if (key && !key.revoked_at && (!key.expires_at || new Date(key.expires_at) > new Date())) {
      return {
        kind: "api_key",
        userId: key.user_id,
        apiKeyId: key.id,
        scopes: (key.scopes ?? []) as string[],
        rateLimit: key.rate_limit_per_min ?? 60,
        bucketKey: `apikey:${key.id}`,
      };
    }
  }

  // JWT path
  const userId = await getAuthUserId(req);
  if (userId) {
    return { kind: "user", userId, rateLimit: 120, bucketKey: `user:${userId}` };
  }

  return { kind: "anon", userId: null, rateLimit: 30, bucketKey: `ip:${ip}` };
}
