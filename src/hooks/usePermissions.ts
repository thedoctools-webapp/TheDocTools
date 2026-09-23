// Phase 1 | One permission source for the whole app.
// Roles are never checked by name in UI code: every gate asks for a permission
// key, which is resolved from role_permissions in the database. Promoting a
// user therefore changes what they can see with no code change.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

export const usePermissions = () => {
  const { user } = useAuth();

  const { data: roles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ["my-roles", user?.id],
    queryFn: async () => {
      if (!user?.id) return [] as string[];
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (error) return [] as string[];
      return (data ?? []).map((r) => String(r.role));
    },
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
  });

  const { data: slugs = [], isLoading: permsLoading } = useQuery({
    queryKey: ["my-permissions", roles.join(",")],
    queryFn: async () => {
      if (roles.length === 0) return [] as string[];
      const { data, error } = await supabase
        .from("role_permissions")
        .select("permission_slug")
        .in("role", roles);
      if (error) return [] as string[];
      return Array.from(new Set((data ?? []).map((r) => r.permission_slug)));
    },
    enabled: roles.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  const set = useMemo(() => new Set(slugs), [slugs]);

  return {
    roles,
    permissions: slugs,
    can: (slug: string) => set.has(slug),
    canAny: (list: string[]) => list.some((s) => set.has(s)),
    isLoading: rolesLoading || permsLoading,
  };
};
