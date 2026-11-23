export type SecurityEventSeverity = "info" | "low" | "medium" | "high" | "critical";

const SEVERITIES: readonly SecurityEventSeverity[] = ["info", "low", "medium", "high", "critical"];

export function canIngestSecurityEvents(actorId: string | null): boolean {
  return typeof actorId === "string" && actorId.length > 0;
}

export function severityForSecurityEvent(value: unknown, isAdmin: boolean): SecurityEventSeverity {
  const severity = SEVERITIES.includes(value as SecurityEventSeverity)
    ? value as SecurityEventSeverity
    : "info";
  return isAdmin ? severity : "info";
}