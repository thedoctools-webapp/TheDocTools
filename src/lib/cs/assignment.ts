/**
 * Phase 11 | Ticket assignment & routing.
 *
 * Pure selection logic so it is unit-testable and reusable by both the UI and
 * the automation worker. Never returns an agent that is unavailable, inactive,
 * over capacity, or missing a required skill.
 */
import type { Agent, AssignmentStrategy, SupportQueue, TicketPriority } from "./types";

export interface AgentLoad {
  agentId: string;
  openTickets: number;
  activeChats: number;
  lastAssignedAt?: string | null;
}

export interface RouteInput {
  agents: Agent[];
  loads: AgentLoad[];
  requiredSkills?: string[];
  language?: string | null;
  teamId?: string | null;
  strategy: AssignmentStrategy;
  channel?: "ticket" | "chat";
}

export function eligibleAgents(input: RouteInput): Agent[] {
  const { agents, loads, requiredSkills = [], language, teamId, channel = "ticket" } = input;
  const loadOf = (id: string) => loads.find((l) => l.agentId === id);
  return agents.filter((a) => {
    if (!a.is_active) return false;
    if (a.availability !== "available") return false;
    if (teamId && a.team_id !== teamId) return false;
    if (requiredSkills.length && !requiredSkills.every((s) => a.skills.includes(s))) return false;
    if (language && a.languages.length && !a.languages.includes(language)) return false;
    const load = loadOf(a.user_id);
    if (!load) return true;
    return channel === "chat"
      ? load.activeChats < a.max_concurrent_chats
      : load.openTickets < a.max_concurrent_tickets;
  });
}

/** Returns the selected agent's `user_id`, or null when nobody is eligible. */
export function routeAssignment(input: RouteInput): { userId: string; reason: string } | null {
  const pool = eligibleAgents(input);
  if (pool.length === 0) return null;
  const loadOf = (id: string) => input.loads.find((l) => l.agentId === id);
  const channel = input.channel ?? "ticket";
  const load = (a: Agent) =>
    channel === "chat" ? loadOf(a.user_id)?.activeChats ?? 0 : loadOf(a.user_id)?.openTickets ?? 0;

  switch (input.strategy) {
    case "round_robin": {
      const sorted = [...pool].sort((a, b) => {
        const ta = new Date(loadOf(a.user_id)?.lastAssignedAt ?? 0).getTime();
        const tb = new Date(loadOf(b.user_id)?.lastAssignedAt ?? 0).getTime();
        return ta - tb;
      });
      return { userId: sorted[0].user_id, reason: "round_robin:least_recently_assigned" };
    }
    case "load_based": {
      const sorted = [...pool].sort((a, b) => load(a) - load(b));
      return { userId: sorted[0].user_id, reason: `load_based:open=${load(sorted[0])}` };
    }
    case "skill_based": {
      const req = input.requiredSkills ?? [];
      const sorted = [...pool].sort(
        (a, b) =>
          b.skills.filter((s) => req.includes(s)).length -
            a.skills.filter((s) => req.includes(s)).length ||
          load(a) - load(b),
      );
      return { userId: sorted[0].user_id, reason: "skill_based:best_match" };
    }
    case "priority_based": {
      const sorted = [...pool].sort((a, b) => b.max_concurrent_tickets - a.max_concurrent_tickets || load(a) - load(b));
      return { userId: sorted[0].user_id, reason: "priority_based:highest_capacity" };
    }
    default:
      return null;
  }
}

/** Deterministic queue match from the queue's `match_rules` JSON. */
export function selectQueue(
  queues: SupportQueue[],
  ctx: { category?: string | null; toolSlug?: string | null; source?: string; tags?: string[] },
): SupportQueue | null {
  const active = queues.filter((q) => q.is_active).sort((a, b) => a.position - b.position);
  for (const q of active) {
    const rules = (q.match_rules ?? {}) as Record<string, unknown>;
    if (Object.keys(rules).length === 0) continue;
    const matches = Object.entries(rules).every(([key, value]) => {
      const want = Array.isArray(value) ? value : [value];
      const have =
        key === "category" ? ctx.category
        : key === "tool_slug" ? ctx.toolSlug
        : key === "source" ? ctx.source
        : key === "tag" ? ctx.tags
        : null;
      if (Array.isArray(have)) return have.some((h) => want.includes(h));
      return want.includes(have as never);
    });
    if (matches) return q;
  }
  return active.find((q) => q.is_default) ?? active[0] ?? null;
}

/** Queue ordering: priority weight desc, then age asc. */
export function queuePosition<T extends { priority_slug: string; created_at: string }>(
  tickets: T[],
  priorities: TicketPriority[],
): T[] {
  const weight = (slug: string) => priorities.find((p) => p.slug === slug)?.weight ?? 0;
  return [...tickets].sort(
    (a, b) =>
      weight(b.priority_slug) - weight(a.priority_slug) ||
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
}
