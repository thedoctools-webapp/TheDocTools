export function canTriageLogs(isManagedJob: boolean, isPlatformAdmin: boolean): boolean {
  return isManagedJob || isPlatformAdmin;
}

export function trustedLogLevel(
  value: unknown,
  trusted: boolean,
): "debug" | "info" | "warn" | "error" | "critical" {
  if (!trusted) return "info";
  return value === "debug" || value === "info" || value === "warn" || value === "error" || value === "critical"
    ? value
    : "info";
}