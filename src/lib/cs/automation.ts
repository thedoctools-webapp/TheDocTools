/**
 * Phase 11 | Support automation rule evaluation.
 *
 * Rules are data (`cs_automations.conditions` / `.actions`). This module only
 * evaluates them; side effects are executed by the caller so that permission
 * and audit checks stay in one place.
 */
import type { AutomationAction, AutomationCondition, SupportAutomation, Ticket } from "./types";

function readField(ticket: Partial<Ticket> & Record<string, unknown>, field: string): unknown {
  if (field.includes(".")) {
    return field.split(".").reduce<unknown>((acc, part) => {
      if (acc && typeof acc === "object") return (acc as Record<string, unknown>)[part];
      return undefined;
    }, ticket);
  }
  return ticket[field];
}

export function matchCondition(
  ticket: Partial<Ticket> & Record<string, unknown>,
  cond: AutomationCondition,
): boolean {
  const actual = readField(ticket, cond.field);
  switch (cond.op) {
    case "eq":
      return actual === cond.value;
    case "neq":
      return actual !== cond.value;
    case "in":
      return Array.isArray(cond.value) && (cond.value as unknown[]).includes(actual);
    case "gt":
      return Number(actual) > Number(cond.value);
    case "lt":
      return Number(actual) < Number(cond.value);
    case "contains":
      if (Array.isArray(actual)) return actual.includes(cond.value);
      return String(actual ?? "").toLowerCase().includes(String(cond.value).toLowerCase());
    default:
      return false;
  }
}

export function matchesAutomation(
  ticket: Partial<Ticket> & Record<string, unknown>,
  automation: SupportAutomation,
  trigger: string,
): boolean {
  if (!automation.is_enabled) return false;
  if (automation.trigger_type !== trigger) return false;
  const conditions = automation.conditions ?? [];
  return conditions.every((c) => matchCondition(ticket, c));
}

/** Returns the ordered actions for every automation that matches. */
export function resolveActions(
  ticket: Partial<Ticket> & Record<string, unknown>,
  automations: SupportAutomation[],
  trigger: string,
): { automation: SupportAutomation; actions: AutomationAction[] }[] {
  return [...automations]
    .sort((a, b) => a.position - b.position)
    .filter((a) => matchesAutomation(ticket, a, trigger))
    .map((automation) => ({ automation, actions: automation.actions ?? [] }));
}

/** Guardrail: destructive/high-impact actions require an explicit human grant. */
export const HIGH_IMPACT_ACTIONS = new Set(["escalate", "send_webhook"]);

export function requiresAuthorization(action: AutomationAction): boolean {
  return HIGH_IMPACT_ACTIONS.has(action.kind);
}
