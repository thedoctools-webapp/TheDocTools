// @vitest-environment node
import { describe, expect, it } from "vitest";
import { TOOL_REGISTRY, toolConfigs, toolMenu, toolQaData, toolRoutes, toolSearchIndex, toolSitemapEntries } from "./registry";

describe("tool registry", () => {
  it.each(["md5-generator", "sha1-generator", "sha256-generator", "sha512-generator", "password-generator", "json-validator", "json-minifier", "json-to-csv", "json-to-xml", "json-to-yaml", "json-to-base64"])("registers %s across app discovery and QA", (slug) => {
    const config = toolConfigs.find((item) => item.slug === slug);
    expect(config).toBeDefined();
    expect(toolRoutes.filter((route) => route.path === `/${slug}`)).toHaveLength(1);
    expect(toolSearchIndex.some((item) => item.slug === slug && item.href === `/${slug}`)).toBe(true);
    expect(toolSitemapEntries.filter((item) => item.path === `/${slug}`)).toHaveLength(1);
    expect(toolQaData.some((item) => item.slug === slug && item.privacy === "local")).toBe(true);
    expect(TOOL_REGISTRY.filter((item) => item.config.slug === slug)).toHaveLength(1);
  });

  it("includes the hash generators in the Hash & Security menu", () => {
    const slugs = toolMenu["Hash & Security"]?.map((tool) => tool.href) ?? [];
    expect(slugs).toContain("/sha1-generator");
    expect(slugs).toContain("/sha256-generator");
    expect(slugs).toContain("/sha512-generator");
    expect(slugs).toContain("/md5-generator");
    expect(slugs).toContain("/password-generator");
  });

  it("includes the JSON tools in the JSON Tools menu", () => {
    const slugs = toolMenu["JSON Tools"]?.map((tool) => tool.href) ?? [];
    expect(slugs).toContain("/json-validator");
    expect(slugs).toContain("/json-minifier");
    expect(slugs).toContain("/json-to-csv");
    expect(slugs).toContain("/json-to-xml");
    expect(slugs).toContain("/json-to-yaml");
    expect(slugs).toContain("/json-to-base64");
  });
});