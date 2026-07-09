/**
 * Static loader for the checked-in stale-content report produced by
 * `scripts/audit-content.ts`. Read by the admin content-health dashboard.
 */
import raw from "../../docs/content/reports/stale.json";

export type StaleLevel = "warn" | "fail";

export interface StaleEntry {
  id: string;
  ageDays: number;
  updatedAt: string;
  status: string;
  categoryId: string;
  level: StaleLevel;
  url: string;
}

export interface StaleReport {
  generatedAt: string;
  warnDays: number;
  failDays: number;
  entries: StaleEntry[];
}

export const staleReport = raw as StaleReport;
