import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useSiteSettings() {
  const [map, setMap] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("key, value, is_public")
        .eq("is_public", true);
      if (cancelled) return;
      const out: Record<string, any> = {};
      for (const row of (data as any[]) ?? []) out[row.key] = row.value;
      setMap(out);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);
  return { settings: map, loading, get: (k: string, fallback?: any) => map[k] ?? fallback };
}
