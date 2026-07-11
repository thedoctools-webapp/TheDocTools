// Volume 8 | Notifications service layer.
// In-app reads via RLS; sends are enqueued as dispatch jobs (workers handle egress).
import { supabase } from "@/integrations/supabase/client";

export type Channel = "in_app" | "email" | "digest";

export const inbox = {
  async list(userId: string, limit = 50) {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data ?? [];
  },
  async unreadCount(userId: string) {
    const { count, error } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null);
    if (error) throw error;
    return count ?? 0;
  },
  async markRead(id: string) {
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
  },
  async markAllRead(userId: string) {
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null);
    if (error) throw error;
  },
};

export const preferences = {
  async get(userId: string) {
    const { data, error } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", userId);
    if (error) throw error;
    return data ?? [];
  },
  async set(userId: string, kind: string, channels: Partial<Record<Channel, boolean>>) {
    const { error } = await (supabase as any)
      .from("notification_preferences")
      .upsert({ user_id: userId, kind, ...channels }, { onConflict: "user_id,kind" });
    if (error) throw error;
  },
};

export const templates = {
  async list() {
    const { data, error } = await supabase
      .from("email_templates")
      .select("*")
      .order("slug", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
};

export const dispatch = {
  /** Enqueue a notification job. Workers fan out per user + channel. */
  async enqueue(args: {
    eventName: string;
    userId: string;
    channel: Channel;
    payload: Record<string, unknown>;
    scheduledAt?: string;
  }) {
    const { data, error } = await (supabase as any)
      .from("notification_dispatch_jobs")
      .insert({
        event_name: args.eventName,
        user_id: args.userId,
        channel: args.channel,
        payload: args.payload,
        scheduled_at: args.scheduledAt ?? new Date().toISOString(),
        status: "pending",
      })
      .select()
      .maybeSingle();
    if (error) throw error;
    return data;
  },
};

export const unsubscribe = {
  async redeem(token: string) {
    const { data, error } = await (supabase as any).rpc("consume_unsubscribe_token", {
      _token: token,
    });
    if (error) throw error;
    return data;
  },
};
