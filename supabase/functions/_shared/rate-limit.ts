// Canonical shared rate limiter for edge functions.
// Consolidates the previous `rate-limit.ts` + `rateLimit.ts` split (B-2 in
// the Phase 6 audit). Uses the SECURITY DEFINER `check_rate_limit` DB function
// so multiple function instances agree on state. Fails open on infra error.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { rateLimitAllows, visitorAddress, visitorBucket, VISITOR_LIMITS, type VisitorScope } from "./rate-limit-policy.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// Returns true when allowed, false when limited.
export async function rateLimit(bucket: string, limit = 60, windowSeconds = 60): Promise<boolean> {
  const { data, error } = await admin.rpc("check_rate_limit", {
    _bucket: bucket,
    _limit: limit,
    _window_seconds: windowSeconds,
  });
  if (error) console.error("rateLimit check failed");
  return rateLimitAllows(data, Boolean(error));
}

// Only the platform-written address is used; a forwarded entry typed by the
// sender is ignored.
export function ipFromRequest(req: Request): string {
  return visitorAddress(req.headers);
}

// Compute a stable bucket key: prefer the JWT `sub`, then the client IP.
// Payload is parsed without verification | verification happens elsewhere.
export function bucketIdFor(req: Request, scope: string): string {
  const auth = req.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    const jwt = auth.slice(7);
    try {
      const payload = JSON.parse(atob(jwt.split(".")[1] ?? ""));
      if (payload?.sub) return `${scope}:user:${payload.sub}`;
    } catch {
      // fall through
    }
  }
  return `${scope}:ip:${ipFromRequest(req)}`;
}

// Convenience: return a 429 Response when limited, otherwise null.
export async function enforceRateLimit(
  req: Request,
  scope: string,
  limit: number,
  windowSeconds = 60,
  corsHeaders: Record<string, string> = {},
): Promise<Response | null> {
  const bucket = bucketIdFor(req, scope);
  const allowed = await rateLimit(bucket, limit, windowSeconds);
  if (allowed) return null;
  return new Response(
    JSON.stringify({
      error: "rate_limit_exceeded",
      message: `Too many requests. Limit: ${limit} per ${windowSeconds}s.`,
      bucket_scope: scope,
    }),
    {
      status: 429,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Retry-After": String(windowSeconds),
      },
    },
  );
}


// For handlers open to visitors: one counter per sending address. Returns a 429
// Response when the address is over its limit (or the counter cannot be read),
// otherwise null. Call it after the body has been read, so the host can answer.
export async function enforceVisitorLimit(
  req: Request,
  scope: VisitorScope,
  corsHeaders: Record<string, string> = {},
): Promise<Response | null> {
  const { limit, windowSeconds } = VISITOR_LIMITS[scope];
  if (await rateLimit(visitorBucket(scope, req.headers), limit, windowSeconds)) return null;
  return tooManyRequests(windowSeconds, corsHeaders);
}

export function tooManyRequests(retryAfterSeconds: number, corsHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ error: "rate_limit_exceeded", retry_after_seconds: retryAfterSeconds }), {
    status: 429,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": String(retryAfterSeconds) },
  });
}
