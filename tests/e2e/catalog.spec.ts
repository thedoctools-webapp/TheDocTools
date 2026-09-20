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

  test("sorting switches to a flat paginated list", async ({ page }) => {
    await page.goto("/tools");
    const sort = page.locator("#all-tools-sort");
    await sort.scrollIntoViewIfNeeded();
    await sort.click();
    await page.getByRole("option", { name: /name/i }).click();

    await expect(page).toHaveURL(/sort=name/, { timeout: 10_000 });

    const next = page.getByRole("button", { name: /^next$/i });
    await expect(next).toBeVisible();
    await next.click();
    await expect(page).toHaveURL(/page=2/);
  });
});
