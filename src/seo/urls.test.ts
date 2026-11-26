import { describe, expect, it } from "vitest";
import { url } from "./urls";

describe("tool URL canonical", () => {
  it("uses the shipped flat tool route instead of the nested redirect alias", () => {
    expect(url.tool({ slug: "pdf" }, { slug: "merge-pdf" })).toBe("/merge-pdf");
    expect(url.toolFlat({ slug: "merge-pdf" })).toBe("/merge-pdf");
  });
});