/**
 * Phase 11 | SLA engine.
 *
 * Pure, deterministic business-hour arithmetic. No hardcoded targets: every
 * value comes from a `cs_sla_policies` row and a `cs_business_hours` calendar.
 */
import type { SlaPolicy } from "./types";

export interface BusinessHours {
  id: string;
  name: string;
  timezone: string;
  /** `{ mon: ["09:00","18:00"], ... }` | missing day = closed. */
  schedule: Record<string, [string, string]>;
  holidays?: string[];
}

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

function minutesOfDay(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** True when `at` falls inside the calendar's open window. */
export function isWithinBusinessHours(at: Date, hours: BusinessHours): boolean {
  if (hours.holidays?.includes(isoDate(at))) return false;
  const window = hours.schedule[DAY_KEYS[at.getUTCDay()]];
  if (!window) return false;
  const mins = at.getUTCHours() * 60 + at.getUTCMinutes();
  const end = minutesOfDay(window[1]);
  return mins >= minutesOfDay(window[0]) && mins < (end === 0 ? 1440 : end);
}

/**
 * Add `minutes` of *business* time to `from`, walking the calendar forward.
 * A 24x7 calendar degrades to plain wall-clock addition.
 */
export function addBusinessMinutes(from: Date, minutes: number, hours?: BusinessHours | null): Date {
  if (!hours || Object.keys(hours.schedule ?? {}).length === 0) {
    return new Date(from.getTime() + minutes * 60_000);
  }
  let remaining = minutes;
  const cursor = new Date(from.getTime());
  let guard = 0;

  while (remaining > 0 && guard < 366 * 24 * 60) {
    guard += 1;
    if (!isWithinBusinessHours(cursor, hours)) {
      cursor.setTime(cursor.getTime() + 60_000);
      continue;
    }
    const window = hours.schedule[DAY_KEYS[cursor.getUTCDay()]]!;
    const endMin = minutesOfDay(window[1]) === 0 ? 1440 : minutesOfDay(window[1]);
    const nowMin = cursor.getUTCHours() * 60 + cursor.getUTCMinutes();
    const available = endMin - nowMin;
    const consumed = Math.min(available, remaining);
    cursor.setTime(cursor.getTime() + consumed * 60_000);
    remaining -= consumed;
  }
  return cursor;
}

/** Business minutes elapsed between two instants. */
export function businessMinutesBetween(a: Date, b: Date, hours?: BusinessHours | null): number {
  if (!hours || Object.keys(hours.schedule ?? {}).length === 0) {
    return Math.max(0, Math.round((b.getTime() - a.getTime()) / 60_000));
  }
  let total = 0;
  const cursor = new Date(a.getTime());
  while (cursor < b && total < 366 * 24 * 60) {
    if (isWithinBusinessHours(cursor, hours)) total += 1;
    cursor.setTime(cursor.getTime() + 60_000);
  }
  return total;
}

/**
 * Pick the most specific active policy. Specificity order:
 * company > plan > priority > catch-all, then `position` as tie-breaker.
 */
export function selectSlaPolicy(
  policies: SlaPolicy[],
  ctx: { prioritySlug: string; planSlug?: string | null; companyId?: string | null },
): SlaPolicy | null {
  const active = policies.filter((p) => p.is_active);
  const score = (p: SlaPolicy) => {
    if (p.company_id && p.company_id !== ctx.companyId) return -1;
    if (p.plan_slug && p.plan_slug !== ctx.planSlug) return -1;
    if (p.priority_slug && p.priority_slug !== ctx.prioritySlug) return -1;
    return (p.company_id ? 8 : 0) + (p.plan_slug ? 4 : 0) + (p.priority_slug ? 2 : 0);
  };
  return (
    active
      .map((p) => ({ p, s: score(p) }))
      .filter((x) => x.s >= 0)
      .sort((a, b) => b.s - a.s || a.p.position - b.p.position)[0]?.p ?? null
  );
}

export interface SlaClock {
  firstResponseDueAt: string;
  resolutionDueAt: string;
  escalateAt: string | null;
}

export function computeSlaClock(
  createdAt: Date,
  policy: SlaPolicy,
  hours?: BusinessHours | null,
): SlaClock {
  return {
    firstResponseDueAt: addBusinessMinutes(createdAt, policy.first_response_minutes, hours).toISOString(),
    resolutionDueAt: addBusinessMinutes(createdAt, policy.resolution_minutes, hours).toISOString(),
    escalateAt: policy.escalate_after_minutes
      ? addBusinessMinutes(createdAt, policy.escalate_after_minutes, hours).toISOString()
      : null,
  };
}

export interface SlaState {
  firstResponseRemainingMinutes: number | null;
  resolutionRemainingMinutes: number | null;
  firstResponseBreached: boolean;
  resolutionBreached: boolean;
  /** True when < 20% of the window remains | drives `SLAApproaching`. */
  approaching: boolean;
  paused: boolean;
}

export function evaluateSla(
  ticket: {
    created_at: string;
    first_response_due_at: string | null;
    resolution_due_at: string | null;
    first_responded_at: string | null;
    resolved_at: string | null;
    sla_paused_at: string | null;
    sla_paused_ms: number;
  },
  now: Date = new Date(),
  hours?: BusinessHours | null,
): SlaState {
  const paused = !!ticket.sla_paused_at;
  const pauseOffset = (ticket.sla_paused_ms || 0) + (paused ? now.getTime() - new Date(ticket.sla_paused_at!).getTime() : 0);
  const effectiveNow = new Date(now.getTime() - pauseOffset);

  const remaining = (due: string | null, done: string | null) => {
    if (!due) return null;
    if (done) return 0;
    return businessMinutesBetween(effectiveNow, new Date(due), hours) *
      (new Date(due) >= effectiveNow ? 1 : -1);
  };

  const frRemaining = remaining(ticket.first_response_due_at, ticket.first_responded_at);
  const resRemaining = remaining(ticket.resolution_due_at, ticket.resolved_at);
  const frBreached =
    !ticket.first_responded_at && !!ticket.first_response_due_at && new Date(ticket.first_response_due_at) < effectiveNow;
  const resBreached =
    !ticket.resolved_at && !!ticket.resolution_due_at && new Date(ticket.resolution_due_at) < effectiveNow;

  const total = ticket.resolution_due_at
    ? businessMinutesBetween(new Date(ticket.created_at), new Date(ticket.resolution_due_at), hours)
    : 0;
  const approaching =
    !paused &&
    !resBreached &&
    total > 0 &&
    resRemaining !== null &&
    resRemaining > 0 &&
    resRemaining <= Math.max(5, total * 0.2);

  return {
    firstResponseRemainingMinutes: frRemaining,
    resolutionRemainingMinutes: resRemaining,
    firstResponseBreached: frBreached,
    resolutionBreached: resBreached,
    approaching,
    paused,
  };
}

export function formatRemaining(minutes: number | null): string {
  if (minutes === null) return "|";
  const abs = Math.abs(minutes);
  const label = abs >= 1440
    ? `${Math.floor(abs / 1440)}d ${Math.floor((abs % 1440) / 60)}h`
    : abs >= 60
      ? `${Math.floor(abs / 60)}h ${abs % 60}m`
      : `${abs}m`;
  return minutes < 0 ? `-${label}` : label;
}
