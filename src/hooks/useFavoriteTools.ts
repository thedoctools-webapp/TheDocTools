// Server-synced favorites. Falls back to localStorage for signed-out users
// and mirrors both directions on sign-in.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const STORAGE_KEY = "doctools-favorites";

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

export const useFavoriteTools = () => {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState<string[]>(readLocal);

  // Initial sync + reconcile
  useEffect(() => {
    if (!user) {
      setFavorites(readLocal());
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("favorites")
        .select("tool_slug")
        .eq("user_id", user.id);
      const server = (data ?? []).map((r: any) => r.tool_slug);
      const local = readLocal();
      const merged = Array.from(new Set([...server, ...local]));

      // Push any local-only entries up to the server
      const missing = merged.filter((s) => !server.includes(s));
      if (missing.length) {
        await (supabase as any)
          .from("favorites")
          .insert(missing.map((tool_slug) => ({ user_id: user.id, tool_slug })));
      }

      writeLocal(merged);
      setFavorites(merged);
    })();
  }, [user]);

  const toggleFavorite = useCallback(
    async (href: string) => {
      setFavorites((prev) => {
        const next = prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href];
        writeLocal(next);
        return next;
      });
      if (!user) return;
      const isFav = favorites.includes(href);
      if (isFav) {
        await supabase
          .from("favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("tool_slug", href);
      } else {
        await (supabase as any)
          .from("favorites")
          .insert({ user_id: user.id, tool_slug: href });
      }
    },
    [user, favorites],
  );

  const isFavorite = useCallback((href: string) => favorites.includes(href), [favorites]);

  return { favorites, toggleFavorite, isFavorite };
};
