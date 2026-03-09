import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

export const useUserRole = () => {
  const { user } = useAuth();

  const { data: roles = [], isLoading } = useQuery({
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

  const hasRole = (role: AppRole) => roles.includes(role);

  return {
    roles,
    isAdmin: hasRole("admin"),
    isModerator: hasRole("moderator"),
    isLoading,
    hasRole,
  };
};
