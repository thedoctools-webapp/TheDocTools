import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

export interface CategoryTreeNode {
  id: string;
  parent_id: string | null;
  slug: string;
  display_name: string;
  short_description: string | null;
  icon: string | null;
  emoji: string | null;
  color: string | null;
  depth: number;
  path: string;
  sort_order: number;
  status: string;
  visibility: string;
  is_featured: boolean;
  child_count: number;
  children?: CategoryTreeNode[];
}

const TREE_KEY = (code: string) => ["category-tree", code];

function buildTree(rows: CategoryTreeNode[]): CategoryTreeNode[] {
  const map = new Map<string, CategoryTreeNode>();
  rows.forEach((r) => map.set(r.id, { ...r, children: [] }));
  const roots: CategoryTreeNode[] = [];
  map.forEach((n) => {
    if (n.parent_id && map.has(n.parent_id)) {
      map.get(n.parent_id)!.children!.push(n);
    } else {
      roots.push(n);
    }
  });
  const sortRec = (list: CategoryTreeNode[]) => {
    list.sort((a, b) => a.sort_order - b.sort_order || a.display_name.localeCompare(b.display_name));
    list.forEach((n) => n.children && sortRec(n.children));
  };
  sortRec(roots);
  return roots;
}

export function useCategoryTree(taxonomyCode = "tools") {
  const query = useQuery({
    queryKey: TREE_KEY(taxonomyCode),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_category_tree", {
        _taxonomy_code: taxonomyCode,
      });
      if (error) throw error;
      return (data ?? []) as CategoryTreeNode[];
    },
    staleTime: 60_000,
  });

  const tree = useMemo(() => buildTree(query.data ?? []), [query.data]);
  return { ...query, tree, flat: query.data ?? [] };
}

export function useCategoryPath(nodeId: string | null | undefined) {
  return useQuery({
    queryKey: ["category-path", nodeId],
    queryFn: async () => {
      if (!nodeId) return [];
      const { data, error } = await supabase.rpc("get_category_path", { _node_id: nodeId });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!nodeId,
  });
}

export function useCategoryEngine(taxonomyCode = "tools") {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: TREE_KEY(taxonomyCode) });

  const createNode = useMutation({
    mutationFn: async (input: {
      taxonomy_id: string;
      parent_id: string | null;
      slug: string;
      display_name: string;
      short_description?: string;
      icon?: string;
      emoji?: string;
      color?: string;
    }) => {
      const { data, error } = await supabase
        .from("category_nodes")
        .insert({
          taxonomy_id: input.taxonomy_id,
          parent_id: input.parent_id,
          slug: input.slug,
          internal_name: input.slug,
          display_name: input.display_name,
          short_description: input.short_description,
          icon: input.icon,
          emoji: input.emoji,
          color: input.color,
          status: "published",
          visibility: "public",
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Category created");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateNode = useMutation({
    mutationFn: async ({ id, patch }: {
      id: string;
      patch: Database["public"]["Tables"]["category_nodes"]["Update"];
    }) => {
      const { data, error } = await supabase
        .from("category_nodes")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Category updated");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteNode = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("category_nodes")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Category archived");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const moveNode = useMutation({
    mutationFn: async ({ nodeId, newParentId }: { nodeId: string; newParentId: string | null }) => {
      const { data, error } = await supabase.rpc("move_node", {
        _node_id: nodeId,
        _new_parent_id: newParentId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Node moved");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reorderSiblings = useMutation({
    mutationFn: async ({ parentId, orderedIds }: { parentId: string | null; orderedIds: string[] }) => {
      const { data, error } = await supabase.rpc("reorder_siblings", {
        _parent_id: parentId,
        _ordered_ids: orderedIds,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });

  const assignToolToCategory = useMutation({
    mutationFn: async ({
      toolId,
      categoryId,
      isPrimary = false,
    }: {
      toolId: string;
      categoryId: string;
      isPrimary?: boolean;
    }) => {
      const { data, error } = await supabase.rpc("assign_tool_to_category", {
        _tool_id: toolId,
        _category_id: categoryId,
        _is_primary: isPrimary,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Tool assigned");
      qc.invalidateQueries({ queryKey: ["category-assignments"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    createNode,
    updateNode,
    deleteNode,
    moveNode,
    reorderSiblings,
    assignToolToCategory,
  };
}

export function useTaxonomies() {
  return useQuery({
    queryKey: ["taxonomies"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("taxonomies")
        .select("*")
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCategoryVersions(nodeId: string | null) {
  return useQuery({
    queryKey: ["category-versions", nodeId],
    queryFn: async () => {
      if (!nodeId) return [];
      const { data, error } = await supabase
        .from("category_versions")
        .select("*")
        .eq("category_id", nodeId)
        .order("version", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!nodeId,
  });
}
