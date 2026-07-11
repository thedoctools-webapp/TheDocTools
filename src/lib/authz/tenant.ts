// Volume 4 | Tenant guard
// Wraps a Supabase query builder to force an org_id filter. Defense-in-depth
// alongside RLS: catches accidental cross-tenant reads at the call site.

export function withTenant<T extends { eq: (col: string, val: unknown) => T }>(
  qb: T,
  orgId: string,
  column: string = "org_id",
): T {
  if (!orgId) throw new Error("withTenant: orgId is required");
  return qb.eq(column, orgId);
}

export function tenantScope(orgId: string, column: string = "org_id") {
  return <T extends { eq: (col: string, val: unknown) => T }>(qb: T): T =>
    withTenant(qb, orgId, column);
}
