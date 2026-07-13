// Wave 1 | /v1/ai/runs routes.
// Read-only surface over ai_runs, scoped to the caller. Sensitive payload
// columns (input, output) are NOT projected unless explicitly requested
// AND the run row is retained (retain=true, per tenant privacy setting).
import { admin, ServiceException } from "../service.ts";
import type { Caller } from "./caller.ts";
import { parsePagination, parseFields, encodeCursor } from "./pagination.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LIST_FIELDS = [
  "id",
  "tool_id",
  "prompt_id",
  "model",
  "status",
  "tokens_in",
  "tokens_out",
  "cost_credits",
  "duration_ms",
  "created_at",
] as const;

const DETAIL_FIELDS = [...LIST_FIELDS, "error", "workspace_id", "retain"] as const;
const SENSITIVE_FIELDS = ["input", "output"] as const;

export async function handleListAIRuns(url: URL, caller: Caller) {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  const { limit, cursor } = parsePagination(url, { limit: 25, max: 100 });
  const fields = parseFields(url, LIST_FIELDS) ?? [...LIST_FIELDS];
  // Ensure created_at + id are projected so we can emit the next cursor.
  const projection = Array.from(new Set(["id", "created_at", ...fields]));

  let q = admin
    .from("ai_runs")
    .select(projection.join(","))
    .eq("user_id", caller.userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);

  if (cursor?.k === "created_at" && typeof cursor.v === "string") {
    q = q.lt("created_at", cursor.v);
  }
  const { data, error } = await q;
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  const rows = ((data ?? []) as unknown) as Array<Record<string, unknown>>;
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1);
  const nextCursor =
    hasMore && last && typeof last.created_at === "string"
      ? encodeCursor({ k: "created_at", v: last.created_at })
      : null;
  return { items: page, meta: { limit, next_cursor: nextCursor, has_more: hasMore, fields: projection } };
}

export async function handleGetAIRun(id: string, url: URL, caller: Caller) {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  if (!UUID_RE.test(id)) {
    throw new ServiceException({ code: "bad_request", message: "run id must be a UUID" });
  }
  const requested = parseFields(url, [...DETAIL_FIELDS, ...SENSITIVE_FIELDS]);
  const fields = requested ?? [...DETAIL_FIELDS];
  // Always fetch retain so we can decide whether to strip sensitive fields.
  const projection = Array.from(new Set(["id", "user_id", "retain", ...fields]));

  const { data, error } = await admin
    .from("ai_runs")
    .select(projection.join(","))
    .eq("id", id)
    .eq("user_id", caller.userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  if (!data) throw new ServiceException({ code: "not_found", message: `AI run '${id}' not found` });

  const row = (data as unknown) as Record<string, unknown>;
  // Strip input/output when retain=false, even if the caller asked for them.
  // This enforces the privacy invariant server-side, not just in the client.
  if (!row.retain) {
    for (const k of SENSITIVE_FIELDS) delete row[k];
  }
  return row;
}

export function matchAIRunPath(path: string): string | null {
  const m = path.match(/^\/v1\/ai\/runs\/([^/]+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}
