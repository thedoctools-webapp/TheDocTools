import { describe, expect, it } from "vitest";
import { AD_RELEASE_APPROVED, DEFAULT_AD_SETTINGS, editorialPlacementDecision, type EditorialAdSettings } from "./editorialAdvertising";
const page = { path: "/blog/guide", published: true, reviewed: true, surface: "editorial" as const, consentVerified: true };
// Synthetic public publisher identifier for isolated policy tests, never a configured account.
const enabled: EditorialAdSettings = { ...DEFAULT_AD_SETTINGS, enabled: true, editorialEnabled: true, publisherApproved: true, publisherId: "ca-pub-0000000000000000", placements: { top: true, middle: true, bottom: true, sidebar: true } };
describe("disabled editorial advertising", () => {
  it("keeps advertising and release activation disabled by default", () => {
    expect(AD_RELEASE_APPROVED).toBe(false);
    expect(editorialPlacementDecision(DEFAULT_AD_SETTINGS, page, "top").allowed).toBe(false);
  });
  it("excludes tools, tool aliases, private pages and embedded tool surfaces regardless of switches", () => {
    for (const path of ["/merge-pdf", "/tools/merge-pdf", "/tools/pdf/merge-pdf", "/dashboard", "/share/token", "/docs/guide", "/privacy"]) expect(editorialPlacementDecision(enabled, { ...page, path }, "top").allowed).toBe(false);
    expect(editorialPlacementDecision(enabled, { ...page, surface: "tool" }, "top").allowed).toBe(false);
  });
  it("requires reviewed publication, verified advertising consent and production environment", () => {
    expect(editorialPlacementDecision(enabled, { ...page, published: false }, "top").allowed).toBe(false);
    expect(editorialPlacementDecision(enabled, { ...page, reviewed: false }, "top").allowed).toBe(false);
    expect(editorialPlacementDecision(enabled, { ...page, consentVerified: false }, "top").allowed).toBe(false);
    expect(editorialPlacementDecision({ ...enabled, environment: "staging" }, page, "top").allowed).toBe(false);
    expect(editorialPlacementDecision(enabled, page, "top").allowed).toBe(true);
  });
  it("honors per-page, category and placement exclusions", () => {
    expect(editorialPlacementDecision({ ...enabled, excludedPaths: [page.path] }, page, "top").allowed).toBe(false);
    expect(editorialPlacementDecision({ ...enabled, excludedCategories: ["Guides"] }, { ...page, category: "Guides" }, "top").allowed).toBe(false);
    expect(editorialPlacementDecision({ ...enabled, placements: { ...enabled.placements, top: false } }, page, "top").allowed).toBe(false);
  });
});