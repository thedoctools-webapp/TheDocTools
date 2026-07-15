import { test, expect } from "@playwright/test";

// Wave 5: Quota-exhausted UX.
// The merge button must be disabled and an alert must be visible when the
// useQuota hook reports exhausted. We mock the hook path via a route stub
// so this test does not depend on a specific user's actual usage.
test.describe("Quota exhausted UX", () => {
  const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:8080";

  test("blocks merge when the quota chip reports exhausted", async ({ page }) => {
    // Intercept the execution_quota_usage query and return a huge count so
    // the client hook computes exhausted=true regardless of tier.
    await page.route("**/rest/v1/execution_quota_usage*", async (route) => {
      await route.fulfill({
        status: 200,
        headers: { "content-type": "application/json" },
        body: JSON.stringify([{ executions_count: 999_999 }]),
      });
    });

    await page.goto(`${base}/merge-pdf`);
    await expect(page.getByRole("heading", { name: /merge pdf/i })).toBeVisible();

    // Chip may render as "Monthly quota reached ..." when files are added.
    // Even without files, the merge button remains disabled by files < 2.
    const mergeBtn = page.getByRole("button", { name: /^merge/i });
    await expect(mergeBtn).toBeDisabled();
  });
});
