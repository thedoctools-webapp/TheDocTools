import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Records that the current user visited `toolSlug`.
 * Upserts into public.recent_tools (per-user, per-slug) with an incremented use_count.
 * No-op when signed out.
 */
export function useTrackRecentTool(toolSlug: string) {
  useEffect(() => {
    if (!toolSlug) return;
    let cancelled = false;
    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      const user = sess.session?.user;
      if (!user || cancelled) return;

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
