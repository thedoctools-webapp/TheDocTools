// Shared rate limiter for edge functions. Uses the SECURITY DEFINER
// `check_rate_limit` DB function so multiple function instances agree on state.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

export async function rateLimit(bucket: string, limit = 60, windowSeconds = 60): Promise<boolean> {
  const { data, error } = await admin.rpc("check_rate_limit", {
    _bucket: bucket,
    _limit: limit,
    _window_seconds: windowSeconds,
  });
  if (error) {
    // fail-open on infra error so real users aren't blocked by a rate-limit outage
    console.error("rateLimit error", error);
    return true;
  }
  return data === true;
}

export function ipFromRequest(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
