import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function useForumCategories() {
  return useQuery({
    queryKey: ["forum_categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_categories")
        .select("*")
        .eq("is_active", true)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });
}

export function useForumThreads(categoryId?: string | null) {
  return useQuery({
    queryKey: ["forum_threads", categoryId ?? "all"],
    queryFn: async () => {
      let q = supabase
        .from("forum_threads")
        .select("*, forum_categories(name,slug)")
        .eq("status", "published")
        .order("is_pinned", { ascending: false })
        .order("last_activity_at", { ascending: false })
        .limit(50);
      if (categoryId) q = q.eq("category_id", categoryId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
}

export function useForumThread(slug: string) {
  return useQuery({
    queryKey: ["forum_thread", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_threads")
        .select("*, forum_categories(name,slug)")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!slug,
  });
}

export function useForumPosts(threadId?: string) {
  return useQuery({
    queryKey: ["forum_posts", threadId],
    queryFn: async () => {
      if (!threadId) return [];
      const { data, error } = await supabase
        .from("forum_posts")
        .select("*")
        .eq("thread_id", threadId)
        .eq("status", "published")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!threadId,
  });
}

export function useCreateThread() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (input: { category_id: string; title: string; body: string }) => {
      if (!user) throw new Error("Sign in to post");
      const slug =
        input.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")
          .slice(0, 60) +
        "-" +
        Math.random().toString(36).slice(2, 7);
      const { data, error } = await supabase
        .from("forum_threads")
        .insert({
          category_id: input.category_id,
          title: input.title,
          body: input.body,
          slug,
          author_id: user.id,
          status: "published",
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["forum_threads"] }),
  });
}

export function useCreatePost() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (input: { thread_id: string; body: string }) => {
      if (!user) throw new Error("Sign in to reply");
      const { data, error } = await supabase
        .from("forum_posts")
        .insert({
          thread_id: input.thread_id,
          body: input.body,
          author_id: user.id,
          status: "published",
        })
        .select()
        .single();
      if (error) throw error;
      await supabase
        .from("forum_threads")
        .update({
          last_activity_at: new Date().toISOString(),
          reply_count: (await supabase
            .from("forum_posts")
            .select("id", { count: "exact", head: true })
            .eq("thread_id", input.thread_id)).count ?? 0,
        })
        .eq("id", input.thread_id);
      return data;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["forum_posts", v.thread_id] });
      qc.invalidateQueries({ queryKey: ["forum_threads"] });
    },
  });
}

export function useVotePost() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (input: { post_id: string; value: 1 | -1; thread_id: string }) => {
      if (!user) throw new Error("Sign in to vote");
      const { error } = await supabase
        .from("forum_post_votes")
        .upsert(
          { post_id: input.post_id, user_id: user.id, value: input.value },
          { onConflict: "post_id,user_id" },
        );
      if (error) throw error;
    },
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["forum_posts", v.thread_id] }),
  });
}
