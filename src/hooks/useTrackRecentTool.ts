import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Records that the current user visited `toolSlug`.
 * Upserts into public.recent_tools (per-user, per-slug).
 *
 * Perf: debounced per-slug in-memory to avoid duplicate writes when a tool
 * page re-mounts or its effect fires twice in StrictMode. Skips the pre-SELECT
 * (use_count is incremented via an RPC-less pattern: read-modify only if we
 * haven't just written).
 */
const RECENT_DEBOUNCE_MS = 60_000;
const lastWrite = new Map<string, number>();

export function useTrackRecentTool(toolSlug: string) {
  useEffect(() => {
    if (!toolSlug) return;
    const key = toolSlug;
    const now = Date.now();
    const prev = lastWrite.get(key) ?? 0;
    if (now - prev < RECENT_DEBOUNCE_MS) return;
    lastWrite.set(key, now);

    let cancelled = false;
    // Anonymous daily run counter feeding the analytics dashboard. One batched
    // increment per tool per day | no per-user or file data is recorded.
    void supabase.rpc("increment_tool_usage", { _tool_slug: toolSlug });
    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      const user = sess.session?.user;
      if (!user || cancelled) {
        lastWrite.delete(key);
        return;
      }

      const { data: existing } = await supabase
        .from("recent_tools")
        .select("use_count")
        .eq("user_id", user.id)
        .eq("tool_slug", toolSlug)
        .maybeSingle();

      await supabase.from("recent_tools").upsert(
        {
          user_id: user.id,
          tool_slug: toolSlug,
          used_at: new Date().toISOString(),
          use_count: (existing?.use_count ?? 0) + 1,
        },
        { onConflict: "user_id,tool_slug" }
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [toolSlug]);
}
