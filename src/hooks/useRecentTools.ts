// Server-synced recent tools. Falls back to localStorage for signed-out users
// and mirrors both directions on sign-in for cross-device continuity.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const STORAGE_KEY = "doctools-recent";
const MAX = 8;

const readLocal = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
};

const writeLocal = (v: string[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
  } catch {
    // ignore quota errors
  }
};

export const useRecentTools = () => {
  const { user } = useAuth();
  const [recentHrefs, setRecentHrefs] = useState<string[]>(readLocal);

  // On sign-in: merge server + local, push local-only entries up.
  useEffect(() => {
    if (!user) {
      setRecentHrefs(readLocal());
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("recent_tools")
        .select("tool_slug, used_at")
        .eq("user_id", user.id)
        .order("used_at", { ascending: false })
        .limit(MAX);
      const server = (data ?? []).map((r) => r.tool_slug);
      const local = readLocal();
      const merged = Array.from(new Set([...local, ...server])).slice(0, MAX);

      const missing = local.filter((s) => !server.includes(s));
      if (missing.length) {
        await supabase.from("recent_tools").upsert(
          missing.map((tool_slug) => ({
            user_id: user.id,
            tool_slug,
            used_at: new Date().toISOString(),
          })),
          { onConflict: "user_id,tool_slug" },
        );
      }

      writeLocal(merged);
      setRecentHrefs(merged);
    })();
  }, [user]);

  const addRecent = useCallback(
    (href: string) => {
      setRecentHrefs((prev) => {
        const next = [href, ...prev.filter((h) => h !== href)].slice(0, MAX);
        writeLocal(next);
        return next;
      });
      if (user) {
        void supabase.from("recent_tools").upsert(
          { user_id: user.id, tool_slug: href, used_at: new Date().toISOString() },
          { onConflict: "user_id,tool_slug" },
        );
      }
    },
    [user],
  );

  return { recentHrefs, addRecent };
};
