// Phase 15 | Search SDK — ranked full-text search via RPC + click logging.
import { supabase } from "@/integrations/supabase/client";

export interface SearchResult {
  id: string;
  kind: string;
  title: string;
  slug: string;
  excerpt: string;
  url: string;
  score: number;
  popularity: number;
  tags: string[] | null;
}

const SESSION_KEY = "dt_search_session";
function sessionId(): string {
  try {
    let s = localStorage.getItem(SESSION_KEY);
    if (!s) {
      s = crypto.randomUUID();
      localStorage.setItem(SESSION_KEY, s);
    }
    return s;
  } catch {
    return "anon";
  }
}

export async function search(
  q: string,
  opts: { kind?: string; limit?: number; offset?: number; log?: boolean } = {}
): Promise<SearchResult[]> {
  const query = q.trim();
  if (!query) return [];
  const { data, error } = await supabase.rpc("search_query", {
    _q: query,
    _kind: opts.kind ?? null,
    _limit: opts.limit ?? 20,
    _offset: opts.offset ?? 0,
  });
  if (error) {
    console.warn("search_query error", error.message);
    return [];
  }
  const results = (data ?? []) as SearchResult[];
  if (opts.log !== false) {
    supabase
      .rpc("log_search_query", { _q: query, _results: results.length, _session: sessionId() })
      .then(({ data: qid, error: e }) => {
        if (!e && qid) sessionStorage.setItem("dt_last_query_id", String(qid));
      });
  }
  return results;
}

export async function logClick(documentId: string, position: number) {
  const queryId = sessionStorage.getItem("dt_last_query_id");
  await supabase.from("search_click_log").insert({
    document_id: documentId,
    position,
    query_log_id: queryId,
    session_id: sessionId(),
  } as any);
}
