import { test, expect } from "@playwright/test";

test("Landing page: hero renders, no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");

  // Exactly one H1 with the DocTools brand
  const h1 = page.locator("h1");
  await expect(h1).toHaveCount(1);
  await expect(h1).toBeVisible();

  // Popular tools section renders
  await expect(page.getByRole("heading", { name: /popular tools/i })).toBeVisible({ timeout: 10_000 });

  // No runtime console errors (React Router deprecation & Supabase lock recovery are warnings, not errors)
  expect(errors, `Console errors on landing: ${errors.join(" | ")}`).toEqual([]);
});
