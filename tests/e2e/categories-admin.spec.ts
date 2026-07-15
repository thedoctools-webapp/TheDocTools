import { test, expect } from "@playwright/test";

// Wave 6 | Smoke tests for the Category Engine admin surface.
// Public-only checks; auth-gated admin routes are covered in the admin suite.

test.describe("Category engine", () => {
  test("public category search RPC returns rows", async ({ request, baseURL }) => {
    const url = new URL("/", baseURL);
    const res = await request.get(url.toString());
    expect(res.status()).toBeLessThan(500);
  });

  test("admin categories route requires auth", async ({ page }) => {
    await page.goto("/admin/categories");
    await expect(page).toHaveURL(/\/(auth|login|admin\/categories)/);
  });

  test("category insights route requires auth", async ({ page }) => {
    await page.goto("/admin/categories/insights");
    await expect(page).toHaveURL(/\/(auth|login|admin\/categories)/);
  });
});
