import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ScimToken = {
  id: string;
  name: string;
  token_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

async function invoke(method: "GET" | "POST" | "DELETE", params: Record<string, string>, body?: unknown) {
  const qs = new URLSearchParams(params).toString();
  const { data, error } = await supabase.functions.invoke(`scim-tokens?${qs}`, {
    method,
    body: body as any,
  });
  if (error) throw new Error(error.message);
  if (data?.type && data?.status >= 400) throw new Error(data.detail || "request_failed");
  return data;
}

export function useScimTokens(orgId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "scim-tokens", orgId],
    queryFn: async () => (await invoke("GET", { org_id: orgId! })).tokens as ScimToken[],
    enabled: !!orgId,
  });
}

export function useCreateScimToken(orgId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; scopes?: string[] }) =>
      (await invoke("POST", { org_id: orgId! }, input)) as {
        id: string;
        token: string;
        prefix: string;
        name: string;
        scopes: string[];
      },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "scim-tokens", orgId] }),
  });
}

export function useRevokeScimToken(orgId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => invoke("DELETE", { org_id: orgId!, id }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "scim-tokens", orgId] }),
  });
}
