// Wave 3 | /v1/tools routes (catalog bounded context).
// Supports cursor pagination + field selection.

import { z } from "https://esm.sh/zod@3.23.8";
import { admin, ServiceException } from "../service.ts";
import { parsePagination, parseFields, encodeCursor } from "./pagination.ts";

const TOOL_LIST_FIELDS = [
  "slug",
  "name",
  "description",
  "category_id",
  "is_ai",
  "is_featured",
  "is_popular",
] as const;

const TOOL_DETAIL_FIELDS = [
  ...TOOL_LIST_FIELDS,
  "tags",
  "schema_jsonb",
  "updated_at",
] as const;

const ListToolsQuery = z.object({
  category_id: z.string().uuid().optional(),
  is_ai: z.enum(["true", "false"]).optional(),
});

export async function handleListTools(url: URL) {
  const parsed = ListToolsQuery.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ServiceException({
      code: "bad_request",
      message: "Invalid query",
      details: parsed.error.flatten().fieldErrors,
    });
  }
  const q = parsed.data;
  const { limit, cursor } = parsePagination(url, { limit: 25, max: 100 });
  const fields = parseFields(url, TOOL_LIST_FIELDS) ?? [...TOOL_LIST_FIELDS];
  // Slug is the sort/cursor key — always project it so we can emit the next cursor.
  const projection = fields.includes("slug") ? fields : ["slug", ...fields];

  let query = admin
    .from("tools")
    .select(projection.join(","))
    .eq("status", "published")
    .order("slug", { ascending: true })
    .limit(limit + 1); // fetch one extra to detect next page

  if (cursor?.k === "slug" && typeof cursor.v === "string") {
    query = query.gt("slug", cursor.v);
  }
  if (q.category_id) query = query.eq("category_id", q.category_id);
  if (q.is_ai) query = query.eq("is_ai", q.is_ai === "true");

  const { data, error } = await query;
  if (error) throw new ServiceException({ code: "internal", message: error.message });

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1);
  const nextCursor =
    hasMore && last && typeof last.slug === "string"
      ? encodeCursor({ k: "slug", v: last.slug })
      : null;

  return {
    items: page,
    meta: { limit, next_cursor: nextCursor, has_more: hasMore, fields: projection },
  };
}

export async function handleGetTool(slug: string, url: URL) {
  const fields = parseFields(url, TOOL_DETAIL_FIELDS) ?? [...TOOL_DETAIL_FIELDS];
  const { data, error } = await admin
    .from("tools")
    .select(fields.join(","))
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  if (!data) throw new ServiceException({ code: "not_found", message: `Tool '${slug}' not found` });
  return data;
}
