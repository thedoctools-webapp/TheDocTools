// Bulk operations and trash management for the File Platform.
import { supabase } from "@/integrations/supabase/client";
import { deleteFile } from "./client";
import type { FileAsset } from "./types";

async function runAll<T>(ids: string[], fn: (id: string) => Promise<T>) {
  const results = await Promise.allSettled(ids.map(fn));
  const failed = results
    .map((r, i) => ({ r, id: ids[i] }))
    .filter((x) => x.r.status === "rejected")
    .map((x) => x.id);
  return { ok: ids.length - failed.length, failed };
}

export async function bulkDelete(ids: string[], hard = false) {
  return runAll(ids, (id) => deleteFile(id, hard));
}

export async function bulkMove(ids: string[], folderId: string | null) {
  const { error } = await supabase
    .from("file_assets")
    .update({ folder_id: folderId })
    .in("id", ids);
  if (error) throw error;
  return { ok: ids.length, failed: [] as string[] };
}

export async function bulkTag(ids: string[], tags: string[], mode: "add" | "replace" = "add") {
  // Read-modify-write since metadata is JSONB; tags stored at metadata.tags.
  const { data, error } = await supabase
    .from("file_assets")
    .select("id, metadata")
    .in("id", ids);
  if (error) throw error;

  const updates = (data ?? []).map((row) => {
    const meta = (row.metadata as Record<string, unknown> | null) ?? {};
    const existing = Array.isArray((meta as { tags?: unknown }).tags)
      ? ((meta as { tags: string[] }).tags as string[])
      : [];
    const next = mode === "replace" ? [...new Set(tags)] : [...new Set([...existing, ...tags])];
    return { id: row.id as string, metadata: { ...meta, tags: next } };
  });

  const failed: string[] = [];
  await Promise.all(
    updates.map(async (u) => {
      const { error: uerr } = await supabase
        .from("file_assets")
        .update({ metadata: u.metadata })
        .eq("id", u.id);
      if (uerr) failed.push(u.id);
    }),
  );
  return { ok: updates.length - failed.length, failed };
}

// ---------- Trash ----------

export async function listTrash(limit = 100): Promise<FileAsset[]> {
  const { data, error } = await supabase
    .from("file_assets")
    .select("*")
    .eq("status", "deleted")
    .order("deleted_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as FileAsset[];
}

export async function restoreFile(assetId: string): Promise<void> {
  const { error } = await supabase
    .from("file_assets")
    .update({ status: "active", deleted_at: null })
    .eq("id", assetId);
  if (error) throw error;
}

export async function bulkRestore(ids: string[]) {
  const { error } = await supabase
    .from("file_assets")
    .update({ status: "active", deleted_at: null })
    .in("id", ids);
  if (error) throw error;
  return { ok: ids.length, failed: [] as string[] };
}

export async function purgeFile(assetId: string): Promise<void> {
  await deleteFile(assetId, true);
}

export async function bulkPurge(ids: string[]) {
  return runAll(ids, (id) => deleteFile(id, true));
}
