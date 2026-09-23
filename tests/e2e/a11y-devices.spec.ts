import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Cross-device accessibility suite: runs the WCAG 2.2 AA ruleset (including
// color-contrast, which the base suite defers) plus keyboard-reachability and
// responsive-layout assertions at desktop, tablet and mobile widths.
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 1800 },
  { name: "tablet", width: 768, height: 1200 },
  { name: "mobile", width: 390, height: 844 },
];

const ROUTES = ["/", "/tools", "/merge-pdf", "/image-converter", "/pricing"];

async function load(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  // Scroll the whole page so scroll-reveal animations run, then let them
  // settle: axe samples computed colours, and a mid-fade element reports a
  // false contrast failure.
  await page.evaluate(async () => {
    const step = window.innerHeight;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1200);
}

for (const vp of VIEWPORTS) {
  for (const path of ROUTES) {
    test(`a11y ${vp.name} ${path}: wcag + contrast`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      await load(page, path);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      if (blocking.length) {
        console.log(
          JSON.stringify(
            blocking.map((v) => ({ id: v.id, nodes: v.nodes.length, help: v.help })),
            null,
            2,
          ),
        );
      }
      expect(blocking, `serious/critical violations on ${path} @ ${vp.name}`).toEqual([]);
      await ctx.close();
    });

    test(`responsive ${vp.name} ${path}: no horizontal overflow`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      await load(page, path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      // Allow a couple of pixels for sub-pixel rounding and scrollbar gutters.
      expect(overflow, `horizontal overflow on ${path} @ ${vp.name}`).toBeLessThanOrEqual(2);
      await ctx.close();
    });
  }
}

test("keyboard: skip link then interactive elements are reachable", async ({ page }) => {
  await load(page, "/tools");
  await page.keyboard.press("Tab");
  const first = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return { tag: el?.tagName ?? "", text: el?.textContent?.trim().slice(0, 40) ?? "" };
  });
  expect(["A", "BUTTON", "INPUT"]).toContain(first.tag);

  // Tabbing forward must eventually land on the catalogue search field, and
  // every stop must expose an accessible name.
  const names: string[] = [];
  let reachedSearch = false;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return null;
      return {
        tag: el.tagName,
        name:
          el.getAttribute("aria-label") ??
          el.getAttribute("placeholder") ??
          el.textContent?.trim().slice(0, 40) ??
          "",
        isSearch: el.tagName === "INPUT" && (el as HTMLInputElement).type !== "checkbox",
      };
    });
    if (!stop) continue;
    names.push(`${stop.tag}:${stop.name}`);
    if (stop.isSearch) {
      reachedSearch = true;
      break;
    }
  }
  expect(reachedSearch, `never reached the search field. Stops: ${names.join(" | ")}`).toBe(true);
  const unnamed = names.filter((n) => n.endsWith(":"));
  expect(unnamed, `focusable elements without an accessible name: ${unnamed.join(", ")}`).toEqual([]);
});

test("screen reader: landmarks, one h1 and a live region per page", async ({ page }) => {
  for (const path of ROUTES) {
    await load(page, path);
    await expect(page.locator("main"), `main landmark on ${path}`).toHaveCount(1);
    const h1 = await page.locator("h1").count();
    expect(h1, `exactly one h1 on ${path}`).toBe(1);
    await expect(
      page.locator('[aria-live="polite"]').first(),
      `polite live region on ${path}`,
    ).toBeAttached();
  }
});
