// Organisations and workspaces a verified user belongs to. Used to decide
// whether an organisation or tenant label sent by a browser can be kept.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export async function loadTrustedScopes(
  service: SupabaseClient,
  userId: string | null,
): Promise<Set<string>> {
  const scopes = new Set<string>();
  if (!userId) return scopes;
  const [orgs, workspaces] = await Promise.all([
    service.from("org_memberships").select("org_id").eq("user_id", userId).limit(1000),
    service.from("workspace_members").select("workspace_id").eq("user_id", userId).eq("status", "active").limit(1000),
  ]);
  for (const row of orgs.data ?? []) if (row.org_id) scopes.add(String(row.org_id).toLowerCase());
  for (const row of workspaces.data ?? []) if (row.workspace_id) scopes.add(String(row.workspace_id).toLowerCase());
  return scopes;
}
