import { describe, expect, it, vi } from "vitest";
import { AccountExportError, readAllRows } from "./accountExport";

const pager = (all: number[], cap: number) =>
  vi.fn(async (from: number, to: number) => ({
    data: all.slice(from, Math.min(to + 1, from + cap)),
    error: null,
  }));

describe("readAllRows", () => {
  it("returns every row when the list is longer than one page", async () => {
    const all = Array.from({ length: 1234 }, (_, i) => i);
    const rows = await readAllRows("favorites", pager(all, 500), 500);
    expect(rows).toEqual(all);
  });

  it("keeps reading when the server returns fewer rows than requested", async () => {
    const all = Array.from({ length: 250 }, (_, i) => i);
    const fetchPage = pager(all, 100);
    const rows = await readAllRows("recent_activity", fetchPage, 500);
    expect(rows).toEqual(all);
    expect(fetchPage.mock.calls.map((c) => c[0])).toEqual([0, 100, 200, 250]);
  });

  it("fails instead of returning a partial list when a read fails", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: [1, 2], error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "timeout" } });
    await expect(readAllRows("canvas_sessions", fetchPage, 2)).rejects.toBeInstanceOf(
      AccountExportError,
    );
  });
});
