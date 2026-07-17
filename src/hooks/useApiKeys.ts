import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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

export interface ApiRequestLog {
  id: string;
  api_key_id: string | null;
  path: string;
  method: string;
  status: number;
  latency_ms: number | null;
  created_at: string;
}

const KEYS_QK = ["api-keys", "mine"] as const;
const LOGS_QK = ["api-keys", "logs"] as const;

export function useMyApiKeys() {
  return useQuery<ApiKey[]>({
    queryKey: KEYS_QK,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_keys")
        .select("id, name, prefix, scopes, rate_limit_per_min, last_used_at, revoked_at, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ApiKey[];
    },
  });
}

export function useMyApiRequestLogs() {
  return useQuery<ApiRequestLog[]>({
    queryKey: LOGS_QK,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_request_logs")
        .select("id, api_key_id, path, method, status, latency_ms, created_at")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as ApiRequestLog[];
    },
  });
}

export function useCreateApiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, scopes = ["read"] }: { name: string; scopes?: string[] }) => {
      const { data, error } = await supabase.functions.invoke("api-keys?action=create", {
        body: { name: name.trim().slice(0, 80), scopes },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as { key: ApiKey; raw: string };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS_QK });
      toast.success("API key created");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRevokeApiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.functions.invoke("api-keys?action=revoke", {
        body: { id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return true;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS_QK });
      toast.success("API key revoked");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
