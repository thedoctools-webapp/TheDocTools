// Phase 7 | Webhook Platform | browser SDK + React Query hooks.
// The client never sees signing secrets except in the one-time response to
// create / rotate.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type WebhookSubscription = {
  id: string;
  name: string;
  url: string;
  description: string | null;
  event_types: string[];
  filters: Record<string, unknown>;
  environment: "production" | "staging" | "development";
  status: "pending_verification" | "active" | "paused" | "suspended" | "disabled";
  priority: "high" | "standard" | "low";
  max_attempts: number;
  timeout_ms: number;
  rate_limit_per_minute: number;
  concurrency_limit: number;
  verification_method: string;
  verified_at: string | null;
  suspend_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type EndpointHealth = {
  subscription_id: string;
  state: "unknown" | "healthy" | "degraded" | "unhealthy" | "suspended";
  total: number;
  succeeded: number;
  failed: number;
  timeouts: number;
  retries: number;
  success_rate: number | null;
  health_score: number | null;
  p95_latency_ms: number | null;
  consecutive_failures: number;
  last_success_at: string | null;
  last_failure_at: string | null;
};

export type WebhookDelivery = {
  id: string;
  event_id: string;
  subscription_id: string;
  event_type: string;
  queue: string;
  status: "queued" | "delivering" | "succeeded" | "failed" | "dead" | "canceled";
  attempt: number;
  max_attempts: number;
  http_status: number | null;
  latency_ms: number | null;
  error_class: string | null;
  last_error: string | null;
  next_attempt_at: string;
  delivered_at: string | null;
  replay_of: string | null;
  created_at: string;
};

export type WebhookMetrics = {
  window_hours: number;
  subscriptions: number;
  active_subscriptions: number;
  events: number;
  deliveries: number;
  succeeded: number;
  failed: number;
  dead: number;
  queue_depth: number;
  retries: number;
  p95_latency_ms: number | null;
};

async function call<T>(
  action: string,
  opts: { method?: "GET" | "POST"; query?: Record<string, string>; body?: unknown } = {},
): Promise<T> {
  const qs = new URLSearchParams({ action, ...(opts.query ?? {}) }).toString();
  const { data, error } = await supabase.functions.invoke(`webhook-platform?${qs}`, {
    method: opts.method ?? "POST",
    body: opts.body as never,
  });
  if (error) throw new Error(error.message);
  if (data && typeof data === "object" && "title" in data && "status" in data) {
    throw new Error(String((data as { detail?: string; title: string }).detail ?? (data as { title: string }).title));
  }
  return data as T;
}

export const webhookEventCategories = [
  "users", "organizations", "tools", "files", "storage", "ai",
  "billing", "payments", "api", "analytics", "security", "workflows", "webhooks",
] as const;

export function useWebhookEventRegistry() {
  return useQuery({
    queryKey: ["wh", "registry"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wh_event_defs")
        .select("event_type, category, version, description, status")
        .neq("status", "archived")
        .order("category")
        .order("event_type");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });
}

export function useWebhookSubscriptions(orgId: string | undefined) {
  return useQuery({
    queryKey: ["wh", "subscriptions", orgId],
    queryFn: () =>
      call<{ subscriptions: WebhookSubscription[]; health: EndpointHealth[] }>("subscriptions.list", {
        body: { org_id: orgId },
      }),
    enabled: !!orgId,
  });
}

export function useWebhookMetrics(orgId: string | undefined, hours = 24) {
  return useQuery({
    queryKey: ["wh", "metrics", orgId, hours],
    queryFn: () =>
      call<{ metrics: WebhookMetrics }>("metrics", { body: { org_id: orgId, hours } }).then((r) => r.metrics),
    enabled: !!orgId,
    refetchInterval: 30_000,
  });
}

export function useWebhookDeliveries(
  orgId: string | undefined,
  filters: { status?: string; subscription_id?: string; event_type?: string } = {},
) {
  return useQuery({
    queryKey: ["wh", "deliveries", orgId, filters],
    queryFn: () =>
      call<{ deliveries: WebhookDelivery[] }>("deliveries.list", {
        query: Object.fromEntries(Object.entries(filters).filter(([, v]) => !!v)) as Record<string, string>,
        body: { org_id: orgId },
      }).then((r) => r.deliveries),
    enabled: !!orgId,
    refetchInterval: 15_000,
  });
}

export function useWebhookDelivery(id: string | undefined) {
  return useQuery({
    queryKey: ["wh", "delivery", id],
    queryFn: () => call<{ delivery: WebhookDelivery; attempts: unknown[]; event: unknown }>("deliveries.get", {
      body: { id },
    }),
    enabled: !!id,
  });
}

function useInvalidate(orgId: string | undefined) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["wh", "subscriptions", orgId] });
    qc.invalidateQueries({ queryKey: ["wh", "deliveries", orgId] });
    qc.invalidateQueries({ queryKey: ["wh", "metrics", orgId] });
  };
}

export function useCreateWebhookSubscription(orgId: string | undefined) {
  const invalidate = useInvalidate(orgId);
  return useMutation({
    mutationFn: (input: {
      url: string;
      name?: string;
      description?: string | null;
      event_types: string[];
      filters?: Record<string, unknown>;
      environment?: WebhookSubscription["environment"];
      priority?: WebhookSubscription["priority"];
      max_attempts?: number;
      timeout_ms?: number;
    }) =>
      call<{ subscription: WebhookSubscription; secret: string; verification_token: string | null }>(
        "subscriptions.create",
        { body: { ...input, org_id: orgId } },
      ),
    onSuccess: invalidate,
  });
}

export function useUpdateWebhookSubscription(orgId: string | undefined) {
  const invalidate = useInvalidate(orgId);
  return useMutation({
    mutationFn: (input: Partial<WebhookSubscription> & { id: string }) =>
      call<{ subscription: WebhookSubscription }>("subscriptions.update", { body: input }),
    onSuccess: invalidate,
  });
}

export function useWebhookLifecycle(orgId: string | undefined) {
  const invalidate = useInvalidate(orgId);
  const mk = (action: string) =>
    useMutation({ mutationFn: (id: string) => call<unknown>(action, { body: { id } }), onSuccess: invalidate });
  return {
    pause: mk("subscriptions.pause"),
    resume: mk("subscriptions.resume"),
    remove: mk("subscriptions.delete"),
    verify: mk("subscriptions.verify"),
    test: mk("subscriptions.test"),
  };
}

export function useRotateWebhookSecret(orgId: string | undefined) {
  const invalidate = useInvalidate(orgId);
  return useMutation({
    mutationFn: (id: string) =>
      call<{ secret: string; key_version: number; previous_key_expires_at: string }>(
        "subscriptions.rotate_secret",
        { body: { id } },
      ),
    onSuccess: invalidate,
  });
}

export function useReplayWebhooks(orgId: string | undefined) {
  const invalidate = useInvalidate(orgId);
  return useMutation({
    mutationFn: (input: {
      mode: "event" | "delivery" | "failed" | "subscription" | "event_type" | "time_range";
      subscription_id?: string | null;
      event_id?: string | null;
      delivery_id?: string | null;
      event_type?: string | null;
      from_ts?: string | null;
      to_ts?: string | null;
      limit?: number;
    }) =>
      call<{ replay: { id: string; created_count: number; status: string } }>("replay", {
        body: { ...input, org_id: orgId },
      }),
    onSuccess: invalidate,
  });
}
