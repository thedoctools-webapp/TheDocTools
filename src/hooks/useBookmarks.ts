// Wave 21: Blog bookmarks hooks.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface BookmarkedPost {
  post_id: string;
  created_at: string;
  post: {
    id: string;
    slug: string;
    title: string;
    excerpt: string | null;
    cover_image: string | null;
    published_at: string | null;
    reading_time_min: number | null;
  } | null;
}

export function useMyBookmarks() {
  return useQuery({
    queryKey: ["blog_bookmarks", "mine"],
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) return [];
      const { data, error } = await supabase
        .from("blog_bookmarks")
        .select("post_id, created_at, post:blog_posts(id, slug, title, excerpt, cover_image, published_at, reading_time_min)")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as BookmarkedPost[];
    },
  });
}

export function useIsBookmarked(postId: string | undefined) {
  return useQuery({
    queryKey: ["blog_bookmarks", "is", postId],
    enabled: !!postId,
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid || !postId) return false;
      const { data, error } = await supabase
        .from("blog_bookmarks")
        .select("post_id")
        .eq("user_id", uid)
        .eq("post_id", postId)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
}

export function useToggleBookmark() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { postId: string; bookmarked: boolean }) => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) throw new Error("Sign in required");
      if (p.bookmarked) {
        const { error } = await supabase
          .from("blog_bookmarks")
          .delete()
          .eq("user_id", uid)
          .eq("post_id", p.postId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("blog_bookmarks")
          .insert({ user_id: uid, post_id: p.postId });
        if (error) throw error;
      }
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["blog_bookmarks", "mine"] });
      qc.invalidateQueries({ queryKey: ["blog_bookmarks", "is", vars.postId] });
    },
  });
}
