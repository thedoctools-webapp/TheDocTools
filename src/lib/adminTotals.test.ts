import { describe, expect, it } from "vitest";
import { readAllRows } from "./accountExport";
import { eventTotals, signupsByDay, topToolsByRuns } from "./adminTotals";

describe("admin totals", () => {
  it("counts runs beyond the 1,000-row response cap", async () => {
    // 30 days x 355 tools, one run each: 10,650 rows, served 1,000 at a time.
    const all = Array.from({ length: 10650 }, (_, i) => ({ tool_slug: `tool-${i % 355}`, run_count: 1 }));
    const rows = await readAllRows("usage", async (from, to) => ({
      data: all.slice(from, Math.min(to + 1, from + 1000)),
      error: null,
    }), 1000);
    const top = topToolsByRuns(rows);
    expect(top).toHaveLength(10);
    expect(top[0][1]).toBe(30);
    expect(rows.reduce((s, r) => s + r.run_count, 0)).toBe(10650);
  });

  it("adds run counts that arrive as text", () => {
    expect(topToolsByRuns([{ tool_slug: "a", run_count: "2" }, { tool_slug: "a", run_count: 3 }])).toEqual([["a", 5]]);
  });

  it("groups signups by UTC day in date order", () => {
    expect(
      signupsByDay([
        { created_at: "2026-12-02T23:59:59Z" },
        { created_at: "2026-12-01T00:00:00Z" },
        { created_at: "2026-12-02T01:00:00Z" },
      ]),
    ).toEqual([["2026-12-01", 1], ["2026-12-02", 2]]);
  });

  it("sums events over every daily row", () => {
    const rows = Array.from({ length: 450 }, (_, i) => ({ event_name: i % 2 ? "a" : "b", count: 2, unique_users: 1 }));
    const t = eventTotals(rows);
    expect(t.events).toBe(900);
    expect(t.userDays).toBe(450);
    expect(t.topEvents).toEqual([["a", 450], ["b", 450]]);
  });
});
