// Wave 1 | /v1/collections routes.
// Public collections are listable by anyone; private collections require
// the caller to be the curator.
import { admin, ServiceException } from "../service.ts";
import type { Caller } from "./caller.ts";
import { parsePagination, encodeCursor } from "./pagination.ts";

export async function handleListCollections(url: URL, caller: Caller) {
  const { limit, cursor } = parsePagination(url, { limit: 25, max: 100 });

  let q = admin
    .from("collections")
    .select("id, slug, title, description, curator_id, is_public, published_at, updated_at")
    .is("deleted_at", null)
    .order("slug", { ascending: true })
    .limit(limit + 1);

  // Anon + non-curators see only public. Authenticated callers additionally
  // see their own private collections.
  if (caller.userId) {
    q = q.or(`is_public.eq.true,curator_id.eq.${caller.userId}`);
  } else {
    q = q.eq("is_public", true);
  }
  if (cursor?.k === "slug" && typeof cursor.v === "string") {
    q = q.gt("slug", cursor.v);
  }
  const { data, error } = await q;
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  const rows = data ?? [];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1) as { slug?: string } | undefined;
  const nextCursor = hasMore && last?.slug ? encodeCursor({ k: "slug", v: last.slug }) : null;
  return { items: page, meta: { limit, next_cursor: nextCursor, has_more: hasMore } };
}

export async function handleGetCollection(slug: string, caller: Caller) {
  const { data, error } = await admin
    .from("collections")
    .select("id, slug, title, description, curator_id, is_public, published_at, updated_at")
    .eq("slug", slug)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  if (!data) throw new ServiceException({ code: "not_found", message: `Collection '${slug}' not found` });
  if (!data.is_public && data.curator_id !== caller.userId) {
    // Return 404, not 403: don't disclose private-collection existence.
    throw new ServiceException({ code: "not_found", message: `Collection '${slug}' not found` });
  }

  // Include the ordered tool list (join collection_tools).
  const { data: entries } = await admin
    .from("collection_tools")
    .select("tool_id, sort_order, note")
    .eq("collection_id", data.id)
    .order("sort_order", { ascending: true });

  return { ...data, tools: entries ?? [] };
}

export function matchCollectionPath(path: string): string | null {
  const m = path.match(/^\/v1\/collections\/([^/]+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}
