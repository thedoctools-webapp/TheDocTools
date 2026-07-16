// Enqueue helpers for the notification pipeline.
// Callers describe an audience + template + variables; rows land in
// public.notification_dispatch_jobs and the notification-dispatch edge
// function drains them.
import { supabase } from "@/integrations/supabase/client";

export type NotificationChannel = "inapp" | "email" | "push";

export interface EnqueueTarget {
  user_id?: string;
  recipient?: string;
}

export interface EnqueueOptions {
  template: string;
  variables?: Record<string, unknown>;
  channels?: NotificationChannel[];
  scheduled_for?: string;
  event_id?: string;
  targets: EnqueueTarget[];
}

export interface EnqueueResult {
  queued: number;
}

/**
 * Enqueue a notification job for one or more recipients across one or more
 * channels. RLS on notification_dispatch_jobs restricts inserts to owners;
 * server code should call this with the service role client instead.
 */
export async function enqueueNotification(opts: EnqueueOptions): Promise<EnqueueResult> {
  const channels = opts.channels ?? ["inapp"];
  const rows = opts.targets.flatMap((t) =>
    channels.map((channel) => ({
      event_id: opts.event_id ?? null,
      user_id: t.user_id ?? null,
      template_slug: opts.template,
      channel,
      recipient: channel === "email" ? t.recipient ?? null : null,
      variables: (opts.variables ?? {}) as never,
      status: "queued",
      scheduled_for: opts.scheduled_for ?? new Date().toISOString(),
    })),
  );
  if (rows.length === 0) return { queued: 0 };
  const { error } = await supabase.from("notification_dispatch_jobs").insert(rows);
  if (error) throw error;
  return { queued: rows.length };
}

/**
 * Fire-and-forget kick of the dispatcher edge function. Useful right after
 * enqueue so users see in-app notifications without waiting for the cron.
 */
export async function kickDispatcher(): Promise<void> {
  try {
    await supabase.functions.invoke("notification-dispatch", { body: {} });
  } catch {
    // dispatcher is idempotent; a scheduled tick will pick jobs up
  }
}
