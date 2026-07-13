import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type DigestMode = "immediate" | "hourly" | "daily";

export type Webhook = {
  id: string;
  url: string;
  description: string | null;
  events: string[];
  is_active: boolean;
  digest_mode: DigestMode;
  digest_topics: string[];
  created_at: string;
  updated_at: string;
};

export type WebhookDelivery = {
  id: string;
  webhook_id: string;
  event: string;
  status: string;
  response_status: number | null;
  attempts: number;
  delivered_at: string | null;
  next_retry_at: string | null;
  last_error: string | null;
  created_at: string;
};

async function call(
  method: "GET" | "POST" | "DELETE",
  params: Record<string, string>,
  body?: unknown,
) {
  const qs = new URLSearchParams(params).toString();
  const { data, error } = await supabase.functions.invoke(`webhook-admin?${qs}`, {
    method,
    body: body as any,
  });
  if (error) throw new Error(error.message);
  if (data?.type && data?.status >= 400) throw new Error(data.detail || "request_failed");
  return data;
}

export function useWebhooks(orgId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "webhooks", orgId],
    queryFn: async () =>
      (await call("GET", { org_id: orgId!, action: "list" })).webhooks as Webhook[],
    enabled: !!orgId,
  });
}

export function useWebhookDeliveries(orgId: string | undefined, webhookId?: string) {
  return useQuery({
    queryKey: ["admin", "webhook-deliveries", orgId, webhookId ?? "all"],
    queryFn: async () =>
      (await call("GET", {
        org_id: orgId!,
        action: "deliveries",
        ...(webhookId ? { webhook_id: webhookId } : {}),
      })).deliveries as WebhookDelivery[],
    enabled: !!orgId,
    refetchInterval: 10_000,
  });
}

export function useCreateWebhook(orgId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      url: string;
      events: string[];
      description?: string | null;
      digest_mode?: DigestMode;
      digest_topics?: string[];
    }) =>
      (await call("POST", { org_id: orgId!, action: "create" }, input)) as {
        webhook: Webhook;
        secret: string;
      },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "webhooks", orgId] }),
  });
}

export function useUpdateWebhook(orgId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<Webhook> & { id: string }) =>
      (await call("POST", { org_id: orgId!, action: "update" }, input)).webhook as Webhook,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "webhooks", orgId] }),
  });
}

export function useDeleteWebhook(orgId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => call("DELETE", { org_id: orgId!, action: "delete", id }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "webhooks", orgId] }),
  });
}

export function useRotateWebhookSecret(orgId: string | undefined) {
  return useMutation({
    mutationFn: async (id: string) =>
      (await call("POST", { org_id: orgId!, action: "rotate_secret" }, { id })) as { secret: string },
  });
}

export function useTestWebhook(orgId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      call("POST", { org_id: orgId!, action: "test" }, { id }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "webhook-deliveries", orgId] }),
  });
}

export function useReplayDelivery(orgId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (deliveryId: string) =>
      call("POST", { org_id: orgId!, action: "replay" }, { delivery_id: deliveryId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "webhook-deliveries", orgId] }),
  });
}
