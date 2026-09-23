// @vitest-environment node
// Phase 10 | Guardrails for the navigation registry.
// A page cannot ship without declaring the permission it needs, and every staff
// permission must also be covered by the second-factor step-up list.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dashboardNav, allNavItems } from "@/config/dashboardNav";

const SELF_SERVICE_KEYS = new Set([null, "canvas.save", "team.manage", "blog.view", "developer.portal"]);

describe("dashboard navigation registry", () => {
  it("declares a permission key or explicit null for every entry", () => {
    for (const item of allNavItems) {
      expect(item.permission === null || typeof item.permission === "string").toBe(true);
    }
  });

  it("has no duplicate destinations", () => {
    const urls = allNavItems.map((i) => i.url);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("groups every entry under a labelled section", () => {
    for (const section of dashboardNav) {
      expect(section.label.length).toBeGreaterThan(0);
      expect(section.items.length).toBeGreaterThan(0);
    }
  });

  it("requires a second factor for every staff permission it exposes", () => {
    const guard = readFileSync("src/components/app/RequirePermission.tsx", "utf8");
    for (const item of allNavItems) {
      if (item.permission === null || SELF_SERVICE_KEYS.has(item.permission)) continue;
      expect(guard).toContain(`"${item.permission}"`);
    }
  });
});
