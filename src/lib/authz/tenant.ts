// Volume 4 | Tenant guard
// Wraps a Supabase query builder to force an org_id filter. Defense-in-depth
// alongside RLS: catches accidental cross-tenant reads at the call site.

import type { PostgrestFilterBuilder } from "@supabase/postgrest-js";

export function withTenant<T extends PostgrestFilterBuilder<any, any, any>>(
  qb: T,
  orgId: string,
  column: string = "org_id",
): T {
  if (!orgId) throw new Error("withTenant: orgId is required");
  return qb.eq(column, orgId) as T;
}

// Convenience for repositories that always operate under one org.
export function tenantScope(orgId: string, column: string = "org_id") {
  return <T extends PostgrestFilterBuilder<any, any, any>>(qb: T): T =>
    withTenant(qb, orgId, column);
}
