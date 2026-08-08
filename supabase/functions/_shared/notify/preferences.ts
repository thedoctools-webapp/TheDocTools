// Preference + policy evaluation: decides whether a channel may be used.
export type Channel = "email" | "sms" | "push" | "inapp" | "slack" | "discord" | "webhook";

export const MANDATORY_CATEGORIES = new Set(["security", "transactional", "billing"]);

export interface PrefRow {
  channel: Channel;
  category: string;
  enabled: boolean;
  frequency: string;
  locale: string | null;
  timezone: string | null;
  quiet_hours_start: number | null;
  quiet_hours_end: number | null;
}

export interface OrgPolicy {
  allowed_channels: Channel[];
  mandatory_categories: string[];
  blocked_categories: string[];
  quiet_hours_start: number | null;
  quiet_hours_end: number | null;
  timezone: string;
  max_per_user_per_day: number;
}

export interface Decision {
  allowed: boolean;
  reason?: string;
  deferUntil?: string;
  frequency: string;
  locale: string;
}

function inQuietHours(startHour: number, endHour: number, now: Date): boolean {
  const h = now.getUTCHours();
  return startHour <= endHour ? h >= startHour && h < endHour : h >= startHour || h < endHour;
}

function nextQuietExit(endHour: number, now: Date): string {
  const d = new Date(now);
  d.setUTCMinutes(0, 0, 0);
  if (d.getUTCHours() >= endHour) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(endHour);
  return d.toISOString();
}

export function evaluate(args: {
  channel: Channel;
  category: string;
  mandatory: boolean;
  prefs: PrefRow[];
  policy?: OrgPolicy | null;
  now?: Date;
}): Decision {
  const now = args.now ?? new Date();
  const pref = args.prefs.find((p) => p.channel === args.channel && p.category === args.category);
  const locale = pref?.locale ?? "en";
  const mandatory =
    args.mandatory ||
    MANDATORY_CATEGORIES.has(args.category) ||
    (args.policy?.mandatory_categories ?? []).includes(args.category);

  const policy = args.policy;
  if (policy) {
    if (policy.blocked_categories.includes(args.category) && !mandatory) {
      return { allowed: false, reason: "category blocked by organization policy", frequency: "immediate", locale };
    }
    if (!policy.allowed_channels.includes(args.channel) && !mandatory) {
      return { allowed: false, reason: "channel not allowed by organization policy", frequency: "immediate", locale };
    }
  }

  if (pref && !pref.enabled && !mandatory) {
    return { allowed: false, reason: "user preference disabled", frequency: pref.frequency, locale };
  }

  // Quiet hours defer (never applies to mandatory alerts).
  const qs = pref?.quiet_hours_start ?? policy?.quiet_hours_start ?? null;
  const qe = pref?.quiet_hours_end ?? policy?.quiet_hours_end ?? null;
  if (!mandatory && qs !== null && qe !== null && inQuietHours(qs, qe, now)) {
    return { allowed: true, deferUntil: nextQuietExit(qe, now), frequency: pref?.frequency ?? "immediate", locale };
  }

  return { allowed: true, frequency: pref?.frequency ?? "immediate", locale };
}
