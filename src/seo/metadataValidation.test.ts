import { describe, expect, it } from "vitest";
import { applyMetadataOverride, validateMetadataOverride, type MetadataOverride } from "./metadataValidation";
const row: MetadataOverride = { path: "/compress-pdf", title: null, description: null, canonical_url: null, robots: "index,follow", og_image: null, is_active: true };
describe("metadata overrides", () => {
  it("keeps valid page defaults when an override is absent, inactive or invalid", () => {
    const base = { title: "Compress PDF", description: "Compress a PDF locally", canonical: "https://thedoctools.lovable.app/compress-pdf" };
    expect(applyMetadataOverride(base)).toEqual(base);
    expect(applyMetadataOverride(base, { ...row, title: "Changed", is_active: false })).toEqual(base);
    expect(applyMetadataOverride(base, { ...row, canonical_url: "https://evil.example/" })).toEqual(base);
    expect(applyMetadataOverride(base, { ...row, title: "Actual editorial title" }).title).toBe("Actual editorial title");
  });
  it("rejects cross-domain and unrelated canonicals, private image schemes and malformed robots", () => {
    expect(validateMetadataOverride({ ...row, canonical_url: "https://thedoctools.lovable.app/" })).not.toEqual([]);
    expect(validateMetadataOverride({ ...row, og_image: "javascript:evil" })).not.toEqual([]);
    expect(validateMetadataOverride({ ...row, robots: "index,noindex" })).not.toEqual([]);
    expect(validateMetadataOverride({ ...row, path: "/compress-pdf?secret=1" })).not.toEqual([]);
    expect(validateMetadataOverride(row)).toEqual([]);
  });
});