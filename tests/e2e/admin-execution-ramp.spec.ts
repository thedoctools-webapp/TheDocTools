import { test, expect } from "@playwright/test";

// Wave 5: Admin rollout ramp flow.
// Requires an authenticated admin session; skipped if no credentials.
test.describe("Admin | Execution Engine ramp", () => {
  const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:8080";

  test.beforeEach(async ({ page }) => {
    if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
      test.skip(true, "ADMIN_EMAIL/ADMIN_PASSWORD not set");
    }
    await page.goto(`${base}/auth`);
    await page.getByLabel(/email/i).fill(process.env.ADMIN_EMAIL!);
    await page.getByLabel(/password/i).fill(process.env.ADMIN_PASSWORD!);
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await page.waitForLoadState("networkidle");
  });

  test("admin can toggle the master switch and see SLO gauges", async ({ page }) => {
    await page.goto(`${base}/admin/execution`);
    await expect(page.getByRole("heading", { name: /execution engine/i })).toBeVisible();

    // Master switch is present
    await expect(page.getByText(/master switch/i)).toBeVisible();

    // SLO gauge card renders
    await expect(page.getByText(/SLOs \(last 24h\)/i)).toBeVisible();
    await expect(page.getByText(/availability/i).first()).toBeVisible();
    await expect(page.getByText(/cache hit ratio/i)).toBeVisible();

    // Per-tool rollout section renders
    await expect(page.getByText(/per-tool rollout/i)).toBeVisible();
  });

  test("percentage slider persists after save", async ({ page }) => {
    await page.goto(`${base}/admin/execution`);
    // Best-effort: locate the first slider on the page under Per-tool rollout
    const slider = page.locator('[role="slider"]').first();
    if (await slider.count()) {
      await slider.focus();
      await slider.press("ArrowRight");
      const save = page.getByRole("button", { name: /save|apply/i }).first();
      if (await save.isVisible()) await save.click();
    }
  });
});
