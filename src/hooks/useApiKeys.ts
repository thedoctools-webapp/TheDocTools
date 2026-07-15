import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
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

export function useMyApiKeys() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["api_keys", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_keys")
        .select("id,name,prefix,scopes,rate_limit_per_min,last_used_at,revoked_at,created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ApiKey[];
    },
  });
}

export function useCreateApiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; scopes?: string[] }) => {
      const { data, error } = await supabase.functions.invoke("api-keys?action=create", {
        body: input,
      });
      if (error) throw error;
      return data as { key: ApiKey; raw: string };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["api_keys"] });
      toast.success("API key created");
    },
    onError: (e: unknown) => toast.error((e as Error).message),
  });
}

export function useRevokeApiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.functions.invoke("api-keys?action=revoke", {
        body: { id },
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["api_keys"] });
      toast.success("API key revoked");
    },
    onError: (e: unknown) => toast.error((e as Error).message),
  });
}

export interface ApiRequestLogRow {
  id: string;
  path: string;
  method: string;
  status: number;
  latency_ms: number | null;
  created_at: string;
}

export function useMyApiRequestLogs(limit = 50) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["api_request_logs", user?.id, limit],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_request_logs")
        .select("id,path,method,status,latency_ms,created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as ApiRequestLogRow[];
    },
  });
}
