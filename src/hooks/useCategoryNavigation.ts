/**
 * Wave 4 | Dynamic navigation & SEO helpers for the category engine.
 *
 * Consumes the same `get_category_tree` RPC as the admin console but filters
 * to public + published + indexable nodes so menus, breadcrumbs, and JSON-LD
 * can render straight from the taxonomy without code changes.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCategoryTree, type CategoryTreeNode } from "./useCategoryEngine";

export interface CategoryMenuItem {
  id: string;
  slug: string;
  path: string;
  href: string;
  label: string;
  description: string | null;
  icon: string | null;
  emoji: string | null;
  color: string | null;
  depth: number;
  isFeatured: boolean;
  children: CategoryMenuItem[];
}

const HREF_BASE = "/categories";

function isPublic(n: CategoryTreeNode) {
  return n.status === "published" && n.visibility === "public";
}

function toMenu(n: CategoryTreeNode): CategoryMenuItem {
  return {
    id: n.id,
    slug: n.slug,
    path: n.path,
    href: `${HREF_BASE}/${n.path}`,
    label: n.display_name,
    description: n.short_description,
    icon: n.icon,
    emoji: n.emoji,
    color: n.color,
    depth: n.depth,
    isFeatured: n.is_featured,
    children: (n.children ?? []).filter(isPublic).map(toMenu),
  };
}

/** Menu tree ready to render in headers, mega-menus and footers. */
export function useCategoryNavigation(taxonomyCode = "tools") {
  const { tree, isLoading, error } = useCategoryTree(taxonomyCode);

  const menu = useMemo(
    () => tree.filter(isPublic).map(toMenu),
    [tree],
  );

  const featured = useMemo(
    () => menu.filter((m) => m.isFeatured),
    [menu],
  );

  return { menu, featured, isLoading, error };
}

/** Resolve a slug path like "pdf/split-pdf" into the node + its ancestry trail. */
export function useCategoryByPath(pathSlug: string | null | undefined) {
  return useQuery({
    queryKey: ["category-by-path", pathSlug],
    enabled: !!pathSlug,
    queryFn: async () => {
      if (!pathSlug) return null;
      const { data: node, error } = await supabase
        .from("category_nodes")
        .select(
          "id, slug, display_name, short_description, meta_title, meta_description, canonical_url, og_image_url, icon, emoji, color, depth, path, status, visibility, is_indexable",
        )
        .eq("path", pathSlug)
        .maybeSingle();
      if (error) throw error;
      if (!node) return null;

      const { data: trail } = await supabase.rpc("get_category_path", {
        _node_id: node.id,
      });
      return { node, trail: (trail ?? []) as Array<{ id: string; slug: string; display_name: string; path: string }> };
    },
  });
}

/**
 * Compose a schema.org @graph (BreadcrumbList + CollectionPage) for a
 * dynamic category node. Kept dependency-free so admin previews can render it.
 */
export function buildCategoryJsonLd(
  node: {
    display_name: string;
    short_description: string | null;
    meta_description?: string | null;
    path: string;
    canonical_url?: string | null;
  },
  trail: Array<{ display_name: string; path: string }>,
  siteOrigin = "https://thedoctools.lovable.app",
) {
  const abs = (p: string) => `${siteOrigin}${p.startsWith("/") ? p : `/${p}`}`;
  const canonical = node.canonical_url || abs(`${HREF_BASE}/${node.path}`);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonical}#page`,
        url: canonical,
        name: node.display_name,
        description: node.meta_description || node.short_description || undefined,
        publisher: { "@id": `${siteOrigin}/#organization` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteOrigin}/` },
          ...trail.map((t, i) => ({
            "@type": "ListItem",
            position: i + 2,
            name: t.display_name,
            item: abs(`${HREF_BASE}/${t.path}`),
          })),
        ],
      },
    ],
  };
}
