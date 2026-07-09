import { test, expect } from "@playwright/test";

// Smoke coverage: every route should render without a crash and expose an <h1>.
const routes = [
  "/",
  "/merge-pdf",
  "/split-pdf",
  "/compress-pdf",
  "/rotate-pdf",
  "/jpg-to-pdf",
  "/pdf-to-jpg",
  "/add-watermark",
  "/organize-pages",
  "/extract-pages",
  "/remove-pages",
  "/add-page-numbers",
  "/crop-pdf",
  "/sign-pdf",
  "/protect-pdf",
  "/unlock-pdf",
  "/edit-pdf",
  "/annotate-pdf",
  "/all-tools",
  "/embed",
];

for (const path of routes) {
  test(`smoke: ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(res?.status(), `status for ${path}`).toBeLessThan(500);
    await expect(page.locator("h1").first()).toBeVisible({ timeout: 10_000 });
    expect(errors, `runtime errors on ${path}`).toEqual([]);
  });
}
