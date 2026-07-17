import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  rate_limit_per_min: number;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export function useApiKeys() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("api_keys")
      .select("id, name, prefix, scopes, rate_limit_per_min, last_used_at, revoked_at, created_at")
      .order("created_at", { ascending: false });
    if (error) setError(error.message);
    else setKeys((data ?? []) as ApiKey[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createKey = useCallback(
    async (name: string, scopes: string[]): Promise<{ key: ApiKey; raw: string }> => {
      const { data, error } = await supabase.functions.invoke("api-keys?action=create", {
        body: { name, scopes },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      await refresh();
      return data as { key: ApiKey; raw: string };
    },
    [refresh],
  );

  const revokeKey = useCallback(
    async (id: string) => {
      const { data, error } = await supabase.functions.invoke("api-keys?action=revoke", {
        body: { id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      await refresh();
    },
    [refresh],
  );

  return { keys, loading, error, refresh, createKey, revokeKey };
}
