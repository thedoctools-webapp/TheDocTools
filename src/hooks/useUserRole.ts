import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

/**
 * Wave 2 | Admin MFA enforcement.
 * Elevated capabilities (admin, moderator) require an AAL2 session — i.e. the
 * user completed a second factor (TOTP). `isAdmin` and `isModerator` return
 * true ONLY when the role AND the session are AAL2. Use `isAdminRole` /
 * `isModeratorRole` when you need the raw grant (e.g. to prompt for MFA
 * enrollment on the settings page).
 */
export const useUserRole = () => {
  const { user } = useAuth();

  const { data: roles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ["user-roles", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (error) {
        console.error("Error checking roles:", error);
        return [];
      }
      return (data || []).map((r) => r.role);
    },
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
  });

  const { data: aal, isLoading: aalLoading } = useQuery({
    queryKey: ["auth-aal", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error) return { currentLevel: "aal1" as const, nextLevel: "aal1" as const };
      return {
        currentLevel: (data?.currentLevel ?? "aal1") as "aal1" | "aal2",
        nextLevel: (data?.nextLevel ?? "aal1") as "aal1" | "aal2",
      };
    },
    enabled: !!user?.id,
    staleTime: 60 * 1000,
  });

  const isAal2 = aal?.currentLevel === "aal2";
  const mfaRequired = aal ? aal.nextLevel === "aal2" && aal.currentLevel !== "aal2" : false;

  const hasRoleRaw = (role: AppRole) => roles.includes(role);
  const hasRole = (role: AppRole) => hasRoleRaw(role) && isAal2;

  return {
    roles,
    // MFA-gated (safe for privileged UI/route guards)
    isAdmin: hasRoleRaw("admin") && isAal2,
    isModerator: hasRoleRaw("moderator") && isAal2,
    // Raw grants (for enrollment prompts / settings pages)
    isAdminRole: hasRoleRaw("admin"),
    isModeratorRole: hasRoleRaw("moderator"),
    isAal2,
    mfaRequired,
    aalLevel: aal?.currentLevel ?? "aal1",
    isLoading: rolesLoading || aalLoading,
    hasRole,
    hasRoleRaw,
  };
};
