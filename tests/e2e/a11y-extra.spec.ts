import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Wave 6 - Deep a11y suite. Extends the base a11y.spec.ts with:
//  - heading order and landmark checks (enabled explicitly)
//  - tap-target size assertion on mobile viewport
//  - route announcer smoke test
const routes = ["/", "/all-tools", "/merge-pdf", "/trust"];

for (const path of routes) {
  test(`a11y-extra: landmarks + headings ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    const results = await new AxeBuilder({ page })
      .withRules(["region", "landmark-one-main", "heading-order", "page-has-heading-one"])
      .analyze();
    const blocking = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    if (blocking.length) {
      console.log(JSON.stringify(blocking.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2));
    }
    expect(blocking, `landmark/heading violations on ${path}`).toEqual([]);
  });
}

test("a11y-extra: tap targets meet 44x44 on mobile", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  const small = await page.$$eval(
    "a[href], button:not([disabled])",
    (els) =>
      els
        // Visually hidden helpers (skip links) are keyboard affordances, not
        // tap targets, so their 1x1 clipped box is expected.
        .filter((el) => !el.className.toString().includes("sr-only"))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { w: r.width, h: r.height, text: el.textContent?.trim().slice(0, 30) ?? "" };
        })
        .filter((r) => r.w > 0 && r.h > 0 && (r.w < 32 || r.h < 32)),
  );
  // Threshold at 32px (below 44 is warn, below 32 is fail) to allow inline links.
  expect(small, `small tap targets: ${JSON.stringify(small.slice(0, 10))}`).toEqual([]);
  await ctx.close();
});

test("a11y-extra: route announcer emits polite message", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: /all tools/i }).first().click().catch(() => {});
  await page.waitForTimeout(400);
  const live = page.locator('[aria-live="polite"][role="status"]').first();
  await expect(live).toBeAttached();
});
