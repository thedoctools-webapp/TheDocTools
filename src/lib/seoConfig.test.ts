import { describe, expect, it } from "vitest";
import { getToolPageSEO } from "./seoConfig";

describe("getToolPageSEO", () => {
  it("uses the tool's own title and task description when no curated route entry exists", () => {
    expect(getToolPageSEO("/add-arrows-pdf", "Add Arrows to PDF", "Place arrows on selected pages.")).toEqual({
      title: "Add Arrows to PDF | DocTools",
      description: "Place arrows on selected pages.",
    });
  });

  it("keeps curated route metadata when it exists", () => {
    expect(getToolPageSEO("/merge-pdf", "Different visible title", "Different visible description")).toEqual({
      title: "Merge PDF – Combine PDF Files Online Free",
      description: "Merge multiple PDF files into one document. Fast, free, and no registration required.",
    });
  });
});