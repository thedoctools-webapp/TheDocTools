import { test, expect } from "@playwright/test";

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

test.describe("Sign in and sign out", () => {
  test.skip(!email || !password, "Set E2E_EMAIL and E2E_PASSWORD to run auth tests");

  test("signs in, reaches the dashboard, then signs out", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(email!);
    await page.getByLabel("Password", { exact: true }).fill(password!);
    await page.getByRole("button", { name: /^sign in$/i }).click();

    await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });

    // Admin pages explain the second-factor requirement instead of silently redirecting
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: /two-factor verification needed|admin/i }).first(),
    ).toBeVisible({ timeout: 20_000 });

    // The two-factor screen offers enrolment or step-up verification
    await page.goto("/settings/two-factor");
    await expect(page.getByRole("heading", { name: /two-factor authentication/i })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /start setup|verify/i }).first(),
    ).toBeVisible({ timeout: 20_000 });

    await page.goto("/");
    await page.evaluate(() => window.localStorage.clear());
    await page.goto("/login");
    await expect(page.getByRole("button", { name: /^sign in$/i })).toBeVisible();
  });
});

test("password reset is reachable from sign in", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: /forgot password/i }).click();
  await expect(page).toHaveURL(/forgot-password/);
});
