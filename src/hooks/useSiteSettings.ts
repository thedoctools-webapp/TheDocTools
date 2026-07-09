import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type SettingValue = unknown;

interface SettingRow {
  key: string;
  value: SettingValue;
  is_public: boolean;
}

export function useSiteSettings() {
  const [map, setMap] = useState<Record<string, SettingValue>>({});
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("key, value, is_public")
        .eq("is_public", true);
      if (cancelled) return;
      const out: Record<string, SettingValue> = {};
      for (const row of (data as SettingRow[] | null) ?? []) out[row.key] = row.value;
      setMap(out);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);
  return {
    settings: map,
    loading,
    get: <T = SettingValue>(k: string, fallback?: T): T =>
      (map[k] as T) ?? (fallback as T),
  };
}
