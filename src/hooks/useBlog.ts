import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface BlogCategory {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  cover_image: string | null;
  published_at: string | null;
  reading_time_min: number | null;
  category_id: string | null;
  is_featured: boolean;
  category?: { slug: string; name: string } | null;
}

export function useBlogCategories() {
  const [data, setData] = useState<BlogCategory[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("blog_categories")
        .select("id, slug, name, sort_order")
        .order("sort_order", { ascending: true });
      if (!cancelled) {
        setData((data as BlogCategory[]) ?? []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  return { data, loading };
}

export function useBlogPosts(categorySlug?: string) {
  const [data, setData] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      let q = supabase
        .from("blog_posts")
        .select("id, slug, title, excerpt, cover_image, published_at, reading_time_min, category_id, is_featured, category:blog_categories(slug, name)")
        .eq("status", "published")
        .order("published_at", { ascending: false });
      const { data } = await q;
      let list = (data as any[] as BlogPost[]) ?? [];
      if (categorySlug && categorySlug !== "all") {
        list = list.filter((p) => p.category?.slug === categorySlug);
      }
      if (!cancelled) {
        setData(list);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [categorySlug]);
  return { data, loading };
}
