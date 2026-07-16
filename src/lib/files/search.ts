// Wave 8: File search & tagging. Search uses ilike on original_name and
// jsonb containment against metadata.tags so no schema changes are needed.
import { supabase } from "@/integrations/supabase/client";
import type { FileAsset } from "./types";

export interface FileSearchParams {
  query?: string;
  mimePrefix?: string;
  tags?: string[];
  folderId?: string | null;
  limit?: number;
  offset?: number;
}

export async function searchFiles(params: FileSearchParams = {}): Promise<FileAsset[]> {
  const { query, mimePrefix, tags, folderId, limit = 50, offset = 0 } = params;
  let q = supabase
    .from("file_assets")
    .select("*")
    .neq("status", "deleted")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (query && query.trim()) {
    const safe = query.trim().replace(/[%_]/g, (m) => `\\${m}`);
    q = q.or(`original_name.ilike.%${safe}%,display_name.ilike.%${safe}%`);
  }
  if (mimePrefix) q = q.ilike("mime_type", `${mimePrefix}%`);
  if (folderId !== undefined) {
    q = folderId === null ? q.is("folder_id", null) : q.eq("folder_id", folderId);
  }
  if (tags && tags.length) {
    q = q.contains("metadata", { tags });
  }
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as FileAsset[];
}

export async function getAssetTags(assetId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("file_assets")
    .select("metadata")
    .eq("id", assetId)
    .maybeSingle();
  if (error) throw error;
  const meta = (data?.metadata ?? {}) as Record<string, unknown>;
  const t = meta.tags;
  return Array.isArray(t) ? t.filter((x): x is string => typeof x === "string") : [];
}

export async function setAssetTags(assetId: string, tags: string[]): Promise<void> {
  const clean = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))).slice(0, 32);
  const { data: existing, error: readErr } = await supabase
    .from("file_assets")
    .select("metadata")
    .eq("id", assetId)
    .maybeSingle();
  if (readErr) throw readErr;
  const meta = { ...((existing?.metadata as Record<string, unknown>) ?? {}), tags: clean };
  const { error } = await supabase.from("file_assets").update({ metadata: meta }).eq("id", assetId);
  if (error) throw error;
}
