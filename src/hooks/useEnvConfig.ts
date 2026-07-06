import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Resolves the current runtime environment.
 * Order: explicit VITE_APP_ENV → derive from hostname → 'prod'.
 */
export function getCurrentEnvironment(): string {
  const explicit = (import.meta.env.VITE_APP_ENV as string | undefined)?.trim();
  if (explicit) return explicit;
  if (typeof window === "undefined") return "prod";
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") return "local";
  if (host.startsWith("dev.")) return "dev";
  if (host.startsWith("qa.")) return "qa";
  if (host.startsWith("staging.")) return "staging";
  if (host.includes("lovable.app") && host.includes("id-preview")) return "dev";
  return "prod";
}

/**
 * Fetch a single environment-scoped config value with fallback to the
 * `all` scope. Respects public/secret visibility via get_env_config().
 */
export function useEnvConfig<T = unknown>(key: string, fallback?: T) {
  const [value, setValue] = useState<T | undefined>(fallback);
  const [loading, setLoading] = useState(true);
  const env = getCurrentEnvironment();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("get_env_config", {
        _key: key,
        _environment: env,
      });
      if (cancelled) return;
      if (!error && data !== null && data !== undefined) {
        setValue(data as T);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [key, env]);

  return { value, loading, environment: env };
}

/**
 * Fetch all env-scoped configs visible to the caller for the current env,
 * with 'all' overlay. Returns a keyed map for O(1) client-side lookup.
 */
export function useEnvConfigMap() {
  const [map, setMap] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const env = getCurrentEnvironment();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.rpc("list_env_configs", { _environment: env });
      if (cancelled) return;
      const out: Record<string, unknown> = {};
      for (const row of (data as Array<{ key: string; value: unknown }>) ?? []) {
        out[row.key] = row.value;
      }
      setMap(out);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [env]);

  return {
    configs: map,
    loading,
    environment: env,
    get: <T,>(k: string, fallback?: T) => (map[k] as T) ?? fallback,
  };
}
