import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Accessibility CI (R7). Fails on serious/critical WCAG 2.2 AA violations
// across representative routes. Extend as new templates ship.
// Wave 10 | Expanded from 6 -> 14 representative routes so a11y CI
// exercises hubs, workflows, auth, dashboard, and long-form marketing
// pages in addition to the flagship converters.
const routes = [
  "/",
  "/all-tools",
  "/merge-pdf",
  "/split-pdf",
  "/compress-pdf",
  "/pdf-to-word",
  "/image-converter",
  "/tools/pdf",
  "/workflows",
  "/pricing",
  "/blog",
  "/docs",
  "/trust",
  "/embed",
];

for (const path of routes) {
  test(`a11y: ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    // Give lazy components a beat to hydrate.
    await page.waitForLoadState("networkidle").catch(() => {});
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      // Color-contrast on dynamic theme surfaces is audited separately;
      // exclude here to avoid brand-token false positives from axe's
      // contrast heuristic.
      .disableRules(["color-contrast"])
      .analyze();
    const blocking = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    if (blocking.length) {
      console.log(JSON.stringify(blocking.map((v) => ({ id: v.id, nodes: v.nodes.length, help: v.help })), null, 2));
    }
    expect(blocking, `serious/critical a11y violations on ${path}`).toEqual([]);
  });
}
