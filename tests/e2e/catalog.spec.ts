import { test, expect } from "@playwright/test";

test.describe("Public tool catalog", () => {
  test("search filter is reflected in the URL and results", async ({ page }) => {
    await page.goto("/tools");

    const search = page.getByPlaceholder(/search/i).first();
    await search.fill("merge");
    await expect(page).toHaveURL(/q=merge/, { timeout: 10_000 });
    await expect(page.getByRole("link", { name: /merge pdf/i }).first()).toBeVisible();
  });

  test("category link from the URL narrows the catalog", async ({ page }) => {
    await page.goto("/tools?cat=image");
    await expect(page.locator("main")).toContainText(/image/i);
  });

  test("home catalog reveals more tools on demand on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const cards = page.locator("#tool-results > *");
    await expect(cards).toHaveCount(32);
    await page.getByRole("button", { name: "Show more tools" }).click();
    await expect(cards).toHaveCount(64);
    await expect(page.getByText("Showing 64 of 355 tools")).toBeVisible();
  });

  test("home page keeps content visible during the first mobile scroll", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    for (const y of [0, 760, 1520, 2280, 3040, 3800, 5060]) {
      await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const candidates = [...document.querySelectorAll("main h1, main h2, main h3, main a, main button")];
            return candidates.filter((element) => {
              const rect = element.getBoundingClientRect();
              const style = getComputedStyle(element);
              return rect.bottom > 0 && rect.top < window.innerHeight && rect.width > 0 && rect.height > 0 &&
                style.visibility !== "hidden" && Number(style.opacity) > 0.05;
            }).length;
          }),
        )
        .toBeGreaterThan(0);
    }
  });

  test("wide visualizers keep the mobile tool page within the screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    for (const slug of [
      "bezier-easing-visualizer",
      "css-animation-generator",
      "css-clip-path-generator",
      "css-keyframe-timeline",
      "font-pairing-visualizer",
      "glassmorphism-generator",
      "json-to-excel",
      "neumorphism-generator",
      "svg-polygon-generator",
    ]) {
      await page.goto(`/${slug}`);
      await expect(page.locator("main h1")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `horizontal overflow on /${slug}`).toBeLessThanOrEqual(2);
    }
  });

  test("sorting switches to a flat paginated list", async ({ page }) => {
    await page.goto("/tools");
    const sort = page.locator("#all-tools-sort");
    await sort.scrollIntoViewIfNeeded();
    await sort.selectOption("name");

    await expect(page).toHaveURL(/sort=name/, { timeout: 10_000 });

    const next = page.getByRole("button", { name: /^next$/i });
    await expect(next).toBeVisible();
    await next.click();
    await expect(page).toHaveURL(/page=2/);
  });
});
