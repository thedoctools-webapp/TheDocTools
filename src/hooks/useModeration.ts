// P20 moderation hooks | pending blog comments + open forum reports.
// Reads/mutations gated by moderator/admin roles at the RLS layer.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PendingComment {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
}

export interface ForumReport {
  id: string;
  target_type: "thread" | "post" | "comment";
  target_id: string;
  reporter_id: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  created_at: string;
  resolved_at: string | null;
  resolution_note: string | null;
}

export function usePendingComments() {
  return useQuery({
    queryKey: ["mod.comments.pending"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_comments")
        .select("id, post_id, user_id, body, created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as PendingComment[];
    },
    staleTime: 30_000,
  });
}

export function useCommentModeration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      const { error } = await supabase
        .from("blog_comments")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mod.comments.pending"] }),
  });
}

export function useOpenReports() {
  return useQuery({
    queryKey: ["mod.reports.open"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_reports")
        .select("id, target_type, target_id, reporter_id, reason, status, created_at, resolved_at, resolution_note")
        .eq("status", "open")
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as ForumReport[];
    },
    staleTime: 30_000,
  });
}

export function useReportResolution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
      note,
    }: {
      id: string;
      status: "resolved" | "dismissed";
      note?: string;
    }) => {
      const { data: userRes } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("forum_reports")
        .update({
          status,
          resolution_note: note ?? null,
          resolved_at: new Date().toISOString(),
          resolved_by: userRes.user?.id ?? null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mod.reports.open"] }),
  });
}

export function useFileReport() {
  return useMutation({
    mutationFn: async (input: { targetType: "thread" | "post" | "comment"; targetId: string; reason: string }) => {
      const { data: userRes } = await supabase.auth.getUser();
      if (!userRes.user) throw new Error("Sign in required to file a report");
      const { error } = await supabase.from("forum_reports").insert({
        target_type: input.targetType,
        target_id: input.targetId,
        reporter_id: userRes.user.id,
        reason: input.reason,
      });
      if (error) throw error;
    },
  });
}
