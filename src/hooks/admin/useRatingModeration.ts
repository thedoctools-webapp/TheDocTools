import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface PendingRating {
  id: string;
  tool_id: string;
  user_id: string;
  rating: number;
  review: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  moderated_at: string | null;
  moderated_by: string | null;
}

export function useRatingModerationQueue(status: string = "pending") {
  return useQuery({
    queryKey: ["admin", "tool-ratings", status],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tool_ratings")
        .select("*")
        .eq("status", status)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as PendingRating[];
    },
  });
}

export function useModerateRating() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("tool_ratings")
        .update({
          status,
          moderated_at: new Date().toISOString(),
          moderated_by: auth.user?.id ?? null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["admin", "tool-ratings"] });
      toast.success(`Rating ${v.status}`);
    },
    onError: (e: any) => toast.error(e.message ?? "Failed to moderate"),
  });
}
