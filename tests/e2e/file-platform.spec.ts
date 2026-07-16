import { test, expect } from "@playwright/test";

// Wave 14: File Platform E2E smoke.
// Verifies core UI surfaces render and respond without depending on a live
// backend session by stubbing the relevant REST calls.
test.describe("File Platform", () => {
  const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:8080";

  test.beforeEach(async ({ page }) => {
    // Stub asset list.
    await page.route("**/rest/v1/file_assets*", async (route) => {
      await route.fulfill({
        status: 200,
        headers: { "content-type": "application/json" },
        body: JSON.stringify([]),
      });
    });
    // Stub quota view.
    await page.route("**/rest/v1/file_quota_usage*", async (route) => {
      await route.fulfill({
        status: 200,
        headers: { "content-type": "application/json" },
        body: JSON.stringify([{ used_bytes: 0, quota_bytes: 5_000_000_000, asset_count: 0 }]),
      });
    });
    // Stub folder list.
    await page.route("**/rest/v1/file_folders*", async (route) => {
      await route.fulfill({
        status: 200,
        headers: { "content-type": "application/json" },
        body: JSON.stringify([]),
      });
    });
  });

  test("landing page renders without file-platform errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(base);
    await expect(page).toHaveTitle(/./);
    expect(errors.filter((e) => /file|quota|folder/i.test(e))).toEqual([]);
  });
});
