import { describe, expect, it } from "vitest";
import { containsSchemaType } from "./SEOHead";

describe("containsSchemaType", () => {
  it("finds a schema type nested inside a graph and type array", () => {
    expect(containsSchemaType({ "@graph": [{ "@type": ["SoftwareApplication", "WebApplication"] }] }, "SoftwareApplication")).toBe(true);
  });

  it("does not match a different nested schema type", () => {
    expect(containsSchemaType({ "@graph": [{ "@type": "BreadcrumbList" }] }, "SoftwareApplication")).toBe(false);
  });
});