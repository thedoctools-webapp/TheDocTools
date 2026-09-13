// Shared guard for cron-only edge functions.
// These functions run with the service role and must never be callable by
// anonymous internet traffic. pg_cron / pg_net invokes them with the service
// role key (or the dedicated PUMP_INVOKE_SECRET), so we require one of those
// as a bearer token before any body parsing or database work happens.
//
// Usage:
//   const denied = requireCronAuth(req, "my-function");
//   if (denied) return denied;

export function isCronAuthorized(req: Request): boolean {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const pumpSecret = Deno.env.get("PUMP_INVOKE_SECRET") ?? "";
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  if (serviceKey && token === serviceKey) return true;
  if (pumpSecret && token === pumpSecret) return true;
  return false;
}

/**
 * Returns a 401 Response when the caller is not the scheduler, otherwise null.
 * The body is intentionally generic so it leaks no internal detail.
 */
export function requireCronAuth(
  req: Request,
  fnName: string,
  extraHeaders: Record<string, string> = {},
): Response | null {
  if (isCronAuthorized(req)) return null;
  console.warn(`[${fnName}] rejected unauthenticated invocation`);
  return new Response(
    JSON.stringify({ error: "unauthorized", detail: "scheduled job requires service credentials" }),
    { status: 401, headers: { ...extraHeaders, "Content-Type": "application/json" } },
  );
}
