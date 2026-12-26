import { describe, expect, it } from "vitest";
import { auditIssuesCsv, buildAuditSchema, filterAuditIssues, filterLinkCoverage, type BuildAudit } from "./buildAudit";

const report: BuildAudit = {
  source: "Generated HTML", testedAt: "2026-12-26T06:23:00+00:00", urlsChecked: 2, sitemapUrls: 2,
  internalLinks: 3, counts: {}, issues: [],
};
describe("build audit evidence", () => {
  it("refuses invalid timestamps, negative counts and unexpected severities", () => {
    for (const change of [{ testedAt: "yesterday" }, { urlsChecked: -1 }, { issues: [{ path: "/", code: "x", details: "x", severity: "passed" }] }]) {
      expect(buildAuditSchema.safeParse({ ...report, ...change }).success).toBe(false);
    }
  });
  it("keeps older reports without link coverage as unavailable rather than zero", () => {
    expect(buildAuditSchema.parse(report).linkCoverage).toBeUndefined();
  });
  it("searches all findings and orders higher-priority findings first", () => {
    const rows = Array.from({ length: 30 }, (_, n) => ({ path: `/tool-${n}`, code: "orphan", details: "No incoming pages", severity: "P3" as const }));
    rows.push({ path: "/last", code: "orphan", details: "Unique evidence", severity: "P3" });
    expect(filterAuditIssues(rows, "unique evidence", "P3").map((r) => r.path)).toEqual(["/last"]);
    expect(filterAuditIssues([...rows, { path: "/high", code: "canonical", details: "Mismatch", severity: "P1" }], "", "all")[0].path).toBe("/high");
    expect(filterAuditIssues(rows, "", "P1")).toEqual([]);
  });
  it("never counts the homepage as an orphan and distinguishes forwarding from unverified links", () => {
    const rows = [
      { path: "/", incomingPages: 0, outgoingPages: 3, unverifiedLinks: 0, forwardingLinks: 0 },
      { path: "/orphan", incomingPages: 0, outgoingPages: 1, unverifiedLinks: 1, forwardingLinks: 0 },
      { path: "/linked", incomingPages: 2, outgoingPages: 1, unverifiedLinks: 0, forwardingLinks: 1 },
    ];
    expect(filterLinkCoverage(rows, "", "orphans").map((r) => r.path)).toEqual(["/orphan"]);
    expect(filterLinkCoverage(rows, "", "forwarding").map((r) => r.path)).toEqual(["/linked"]);
    expect(filterLinkCoverage(rows, "", "unverified").map((r) => r.path)).toEqual(["/orphan"]);
  });
  it("exports every matching finding with source and timestamp, guarding spreadsheet formulas", () => {
    const rows = Array.from({ length: 31 }, (_, n) => ({ path: `/tool-${n}`, severity: "P3" as const, code: "orphan", details: "=HYPERLINK(\"untrusted\")" }));
    const csv = new TextDecoder().decode(auditIssuesCsv(report, rows));
    expect(csv).toContain("/tool-30");
    expect(csv).toContain(report.testedAt);
    expect(csv).toContain("'=HYPERLINK");
  });
});