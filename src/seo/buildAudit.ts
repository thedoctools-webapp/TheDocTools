import { z } from "zod";
import { toCsv } from "@/tools/shared/csv";

const count = z.number().int().nonnegative();
const path = z.string().startsWith("/").max(4096);
export const buildAuditSchema = z.object({
  source: z.string().min(1),
  testedAt: z.string().datetime({ offset: true }),
  urlsChecked: count,
  sitemapUrls: count,
  internalLinks: count,
  counts: z.record(z.string(), count),
  issues: z.array(z.object({ path, code: z.string(), details: z.string(), severity: z.enum(["P0", "P1", "P2", "P3"]) })),
  linkCoverage: z.array(z.object({
    path, incomingPages: count, outgoingPages: count, unverifiedLinks: count, forwardingLinks: count,
  })).optional(),
});
export type BuildAudit = z.infer<typeof buildAuditSchema>;
export type AuditIssue = BuildAudit["issues"][number];
export type LinkCoverage = NonNullable<BuildAudit["linkCoverage"]>[number];
export const AUDIT_PAGE_SIZE = 25;

export function filterAuditIssues(issues: AuditIssue[], search: string, severity: string): AuditIssue[] {
  const text = search.trim().toLowerCase();
  return issues.filter((i) => (severity === "all" || i.severity === severity)
    && `${i.path} ${i.code} ${i.details}`.toLowerCase().includes(text))
    .sort((a, b) => a.severity.localeCompare(b.severity) || a.path.localeCompare(b.path) || a.code.localeCompare(b.code));
}

export function filterLinkCoverage(rows: LinkCoverage[], search: string, filter: string): LinkCoverage[] {
  const text = search.trim().toLowerCase();
  return rows.filter((r) => r.path.toLowerCase().includes(text)
    && (filter === "orphans" ? r.path !== "/" && r.incomingPages === 0
      : filter === "forwarding" ? r.forwardingLinks > 0
      : filter === "unverified" ? r.unverifiedLinks > 0 : true))
    .sort((a, b) => a.incomingPages - b.incomingPages || a.path.localeCompare(b.path));
}

/** Export all matching findings, not only the visible screenful. */
export function auditIssuesCsv(report: BuildAudit, rows: AuditIssue[]) {
  return toCsv(["Source", "Checked at", "Path", "Severity", "Issue", "Evidence"],
    rows.map((i) => [report.source, report.testedAt, i.path, i.severity, i.code, i.details]));
}

export function linkCoverageCsv(report: BuildAudit, rows: LinkCoverage[]) {
  return toCsv(["Source", "Checked at", "Path", "Incoming source pages", "Outgoing target pages", "Unverified link occurrences", "Forwarding link occurrences"],
    rows.map((r) => [report.source, report.testedAt, r.path, String(r.incomingPages), String(r.outgoingPages), String(r.unverifiedLinks), String(r.forwardingLinks)]));
}