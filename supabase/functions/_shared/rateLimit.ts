// Shared rate-limit helper for edge functions. Uses the public.check_rate_limit
// RPC (bucket_key + limit + window seconds). Falls open on backend error so a
// transient DB blip doesn't take the whole function down.

import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Extract the caller identity for bucketing. Prefer user_id from Authorization
// (JWT `sub`), then x-forwarded-for IP, then a generic "anon" bucket.
export function bucketIdFor(req: Request, scope: string): string {
  const auth = req.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    // Best-effort: cheap parse without verification. Verification is done
    // elsewhere; here we just want a stable bucket key per user.
    const jwt = auth.slice(7);
    try {
      const payload = JSON.parse(atob(jwt.split(".")[1] ?? ""));
      if (payload?.sub) return `${scope}:user:${payload.sub}`;
    } catch {
      // fall through
    }
  }
  const fwd = req.headers.get("x-forwarded-for") ?? "";
  const ip = fwd.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || "unknown";
  return `${scope}:ip:${ip}`;
}

// Returns true when the request is allowed, false when the limit is exceeded.
// Safe defaults: on any RPC error we allow the request to avoid false denials.
export async function isRateLimited(bucket: string, limit: number, windowSeconds = 60): Promise<boolean> {
  try {
    const { data, error } = await admin.rpc("check_rate_limit", {
      _bucket: bucket,
      _limit: limit,
      _window_seconds: windowSeconds,
    });
    if (error) {
      console.warn("rate limit rpc failed, allowing:", error.message);
      return false;
    }
    return data === false;
  } catch (err) {
    console.warn("rate limit exception, allowing:", err);
    return false;
  }
}

// Convenience: throws a JSON 429 Response when limited. Usage:
//   await enforceRateLimit(req, "ai-run", 30);
export async function enforceRateLimit(
  req: Request,
  scope: string,
  limit: number,
  windowSeconds = 60,
  corsHeaders: Record<string, string> = {}
): Promise<Response | null> {
  const bucket = bucketIdFor(req, scope);
  const limited = await isRateLimited(bucket, limit, windowSeconds);
  if (!limited) return null;
  return new Response(
    JSON.stringify({
      error: "rate_limit_exceeded",
      message: `Too many requests. Limit: ${limit} per ${windowSeconds}s.`,
      bucket_scope: scope,
    }),
    {
      status: 429,
      headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": String(windowSeconds) },
    }
  );
}
