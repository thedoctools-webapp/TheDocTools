// Wave 4: Notification preferences hooks.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Channel = "email" | "inapp" | "push";
export type Category = "transactional" | "marketing" | "digest" | "product" | "security";

export interface PrefRow {
  id: string;
  user_id: string;
  channel: Channel;
  category: Category;
  enabled: boolean;
}

export interface DigestRow {
  user_id: string;
  frequency: "daily" | "weekly" | "monthly" | "off";
  next_send_at: string | null;
  last_sent_at: string | null;
}

const DEFAULTS: Array<{ channel: Channel; category: Category; enabled: boolean }> = [
  { channel: "email", category: "transactional", enabled: true },
  { channel: "email", category: "security", enabled: true },
  { channel: "email", category: "product", enabled: true },
  { channel: "email", category: "marketing", enabled: false },
  { channel: "email", category: "digest", enabled: true },
  { channel: "inapp", category: "product", enabled: true },
];

export function useNotificationPrefs() {
  return useQuery({
    queryKey: ["notification_preferences", "mine"],
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) return [];
      const { data, error } = await supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", uid);
      if (error) throw error;
      const rows = (data ?? []) as unknown as PrefRow[];
      // merge with defaults for missing rows
      const map = new Map(rows.map((r) => [`${r.channel}:${r.category}`, r]));
      return DEFAULTS.map((d) => {
        const existing = map.get(`${d.channel}:${d.category}`);
        return existing ?? ({ id: "", user_id: uid, ...d } as PrefRow);
      });
    },
  });
}

export function useUpdatePref() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { channel: Channel; category: Category; enabled: boolean }) => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) throw new Error("Sign in required");
      // security category is not user-suppressible
      if (p.category === "security" || p.category === "transactional") {
        throw new Error("This category cannot be disabled");
      }
      const { error } = await supabase
        .from("notification_preferences")
        .upsert(
          { user_id: uid, channel: p.channel, category: p.category, enabled: p.enabled },
          { onConflict: "user_id,channel,category" },
        );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notification_preferences", "mine"] }),
  });
}

export function useDigestSchedule() {
  return useQuery({
    queryKey: ["notification_digest", "mine"],
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) return null;
      const { data, error } = await supabase
        .from("notification_digests")
        .select("*")
        .eq("user_id", uid)
        .maybeSingle();
      if (error) throw error;
      return (data ?? { user_id: uid, frequency: "weekly", next_send_at: null, last_sent_at: null }) as unknown as DigestRow;
    },
  });
}

export function useUpdateDigest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (frequency: DigestRow["frequency"]) => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) throw new Error("Sign in required");
      const { error } = await supabase
        .from("notification_digests")
        .upsert({ user_id: uid, frequency }, { onConflict: "user_id" });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notification_digest", "mine"] }),
  });
}
