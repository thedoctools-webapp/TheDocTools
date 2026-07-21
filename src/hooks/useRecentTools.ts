// Server-synced recent tools. Falls back to localStorage for signed-out users
// and mirrors both directions on sign-in for cross-device continuity.
//
// Perf: cached via React Query so remounts (Sidebar + Home both mount this)
// don't refetch. staleTime 5 min, no window-focus refetch.
import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
  const qc = useQueryClient();
  const [localHrefs, setLocalHrefs] = useState<string[]>(readLocal);

  const { data: serverHrefs = [] } = useQuery({
    queryKey: ["recent-tools", user?.id],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data } = await supabase
        .from("recent_tools")
        .select("tool_slug, used_at")
        .eq("user_id", user!.id)
        .order("used_at", { ascending: false })
        .limit(MAX);
      return (data ?? []).map((r) => r.tool_slug);
    },
  });

  // On sign-in with new server data: push local-only entries to server once.
  useEffect(() => {
    if (!user) return;
    const local = readLocal();
    const missing = local.filter((s) => !serverHrefs.includes(s));
    if (!missing.length) return;
    void supabase.from("recent_tools").upsert(
      missing.map((tool_slug) => ({
        user_id: user.id,
        tool_slug,
        used_at: new Date().toISOString(),
      })),
      { onConflict: "user_id,tool_slug" },
    );
  }, [user, serverHrefs]);

  const recentHrefs = user
    ? Array.from(new Set([...localHrefs, ...serverHrefs])).slice(0, MAX)
    : localHrefs;

  const addRecent = useCallback(
    (href: string) => {
      setLocalHrefs((prev) => {
        const next = [href, ...prev.filter((h) => h !== href)].slice(0, MAX);
        writeLocal(next);
        return next;
      });
      if (user) {
        // Optimistic cache update — no immediate refetch.
        qc.setQueryData<string[]>(["recent-tools", user.id], (prev = []) =>
          [href, ...prev.filter((h) => h !== href)].slice(0, MAX),
        );
        void supabase.from("recent_tools").upsert(
          { user_id: user.id, tool_slug: href, used_at: new Date().toISOString() },
          { onConflict: "user_id,tool_slug" },
        );
      }
    },
    [user, qc],
  );

  return { recentHrefs, addRecent };
};
