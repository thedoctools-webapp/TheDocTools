// Volume 12 | Data residency enforcement helper for edge functions.
// Resolves the caller tenant's region (from tenants.region or tenant_regions)
// and rejects requests routed to the wrong regional endpoint. Used to keep
// EU / US / AP tenants from crossing borders at the edge.
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export type Region = "us" | "eu" | "ap";

const admin: SupabaseClient = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

/** Region this edge function is deployed to (set via EDGE_REGION secret). */
export function selfRegion(): Region {
  const r = (Deno.env.get("EDGE_REGION") ?? "us").toLowerCase();
  return (["us", "eu", "ap"].includes(r) ? r : "us") as Region;
}

/** Resolve the region for a tenant id. Falls back to 'us'. */
export async function tenantRegion(tenantId: string | null | undefined): Promise<Region> {
  if (!tenantId) return "us";
  const { data } = await admin
    .from("tenants")
    .select("region")
    .eq("id", tenantId)
    .maybeSingle();
  const r = ((data as any)?.region ?? "us").toLowerCase();
  return (["us", "eu", "ap"].includes(r) ? r : "us") as Region;
}

/** Returns a 421 Response if the tenant's region does not match this edge. */
export async function enforceResidency(
  tenantId: string | null,
  headers: HeadersInit = {},
): Promise<Response | null> {
  const want = await tenantRegion(tenantId);
  const have = selfRegion();
  if (want === have) return null;
  return new Response(
    JSON.stringify({
      error: "misdirected_request",
      expected_region: want,
      actual_region: have,
      hint: `Retry against the ${want} regional endpoint.`,
    }),
    { status: 421, headers: { "Content-Type": "application/json", ...headers } },
  );
}
