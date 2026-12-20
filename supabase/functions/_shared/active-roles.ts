// Roles a signed-in account may use right now. A suspended account keeps its
// role records but holds none of them until the suspension is lifted.
type RoleRow = { role: string };

export function rolesWhenActive(
  rows: RoleRow[] | null | undefined,
  suspendedAt: string | null | undefined,
): RoleRow[] {
  if (suspendedAt) return [];
  return rows ?? [];
}

// deno-lint-ignore no-explicit-any
export async function activeRoles(admin: any, userId: string): Promise<RoleRow[]> {
  const [roles, profile] = await Promise.all([
    admin.from("user_roles").select("role").eq("user_id", userId),
    admin.from("profiles").select("suspended_at").eq("id", userId).maybeSingle(),
  ]);
  // If the suspension state cannot be read, grant nothing.
  if (roles.error || profile.error) return [];
  return rolesWhenActive(roles.data, profile.data?.suspended_at);
}
