import { describe, expect, it } from "vitest";
import { canonicalize, url } from "./urls";

describe("tool URL canonical", () => {
  it("removes tracking queries and fragments and normalizes trailing slashes", () => {
    expect(canonicalize("/Compress-Pdf/?utm_source=email#result")).toBe("/compress-pdf");
    expect(canonicalize("/?token=private")).toBe("/");
  });
  it("uses the shipped flat tool route instead of the nested redirect alias", () => {
    expect(url.tool({ slug: "pdf" }, { slug: "merge-pdf" })).toBe("/merge-pdf");
    expect(url.toolFlat({ slug: "merge-pdf" })).toBe("/merge-pdf");
  });
});