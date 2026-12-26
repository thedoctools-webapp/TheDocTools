import { describe, expect, it } from "vitest";
import { safeTrackingPath, safeTrackingProperties } from "./privacy";
describe("product analytics privacy", () => {
  it("drops file names, contents, extracted text, passwords, arbitrary nested data and raw errors", () => {
    const p = safeTrackingProperties("tool.run_failed", { tool_slug: "merge-pdf", filename: "private.pdf", content: "private text", extracted_text: "private text", password: "private", payload: { secret: "private" }, error_code: "Failed reading private.pdf", path: "/private-file-name", file_bytes: 999 }, "/merge-pdf");
    expect(p).toEqual({ path: "/merge-pdf", tool_slug: "merge-pdf", error_code: "unknown" });
  });
  it("counts searches without transmitting the typed query", () => {
    expect(safeTrackingProperties("search.performed", { query: "person@example.com", result_count: 2 }, "/tools")).toEqual({ path: "/tools", result_count: 2, query: "[not collected]" });
  });
  it("strips sensitive URL parts and private-route identifiers", () => {
    expect(safeTrackingPath("/share/private-token?password=secret#data")).toBe("/share");
    expect(safeTrackingPath("/merge-pdf?input=secret#output")).toBe("/merge-pdf");
    expect(safeTrackingProperties("page.viewed", { referrer: "https://example.com/private?token=secret" }, "/")).toEqual({ path: "/", referrer: "other" });
  });
  it("retains measured nonnegative durations and rejects fabricated or malformed numeric data", () => {
    expect(safeTrackingProperties("tool.run_succeeded", { duration_ms: 25, file_count: 2, result_count: NaN, tokens: -1 }, "/merge-pdf")).toEqual({ path: "/merge-pdf", duration_ms: 25, file_count: 2 });
  });
});