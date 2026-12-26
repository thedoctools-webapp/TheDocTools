import { describe, expect, it } from "vitest";
import { summarizeProductEvents, type ProductEventRow } from "./productAnalytics";
const event = (id: string, name: string, properties: Record<string, unknown> = {}): ProductEventRow => ({ event_id: id, name, occurred_at: "2026-12-26T00:00:00Z", properties: { tool_slug: "merge-pdf", ...properties } });
describe("first-party product summaries", () => {
  it("counts actual outcomes once and measures success rate over finished operations", () => {
    const success = event("3", "tool.run_succeeded", { duration_ms: 100 });
    const rows = [event("1", "tool.opened"), event("2", "tool.run_started"), success, success, event("4", "tool.run_failed"), event("5", "tool.output_downloaded")];
    expect(summarizeProductEvents(rows)).toEqual([{ slug: "merge-pdf", views: 1, starts: 1, successes: 1, failures: 1, downloads: 1, successRate: 0.5, averageDurationMs: 100 }]);
  });
  it("shows unavailable rates and durations instead of invented zeros", () => {
    const t = summarizeProductEvents([event("1", "tool.run_started")])[0];
    expect(t.successRate).toBeNull(); expect(t.averageDurationMs).toBeNull();
    expect(summarizeProductEvents([])).toEqual([]);
  });
  it("never includes file names, raw document text or invalid tool identifiers", () => {
    const out = summarizeProductEvents([event("1", "tool.run_succeeded", { filename: "private.pdf", content: "private", duration_ms: NaN }), event("2", "tool.opened", { tool_slug: "private.pdf" })]);
    expect(JSON.stringify(out)).not.toContain("private"); expect(out[0].averageDurationMs).toBeNull();
  });
});