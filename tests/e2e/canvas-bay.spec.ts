import { test, expect } from "@playwright/test";
import { makeSamplePdf } from "./fixtures/make-pdf";

test.describe("Home Canvas bay", () => {
  test("tabs switch and a dropped PDF loads in the browser", async ({ page }) => {
    await page.goto("/");

    const bay = page.getByRole("region", { name: /canvas/i }).first();
    const scope = (await bay.count()) ? bay : page.locator("body");

    // Tabs are real controls and switch the active file kind
    const imagesTab = scope.getByRole("tab", { name: /images/i });
    await imagesTab.scrollIntoViewIfNeeded();
    await imagesTab.click();
    await expect(imagesTab).toHaveAttribute("aria-selected", "true");

    const pdfTab = scope.getByRole("tab", { name: /pdf/i });
    await pdfTab.click();
    await expect(pdfTab).toHaveAttribute("aria-selected", "true");

    // Dropping a real PDF stores it locally and shows the file name
    const pdf = await makeSamplePdf(2, "canvas-bay.pdf");
    await scope.locator('input[type="file"]').first().setInputFiles(pdf);

    await expect(page.getByText("canvas-bay.pdf")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: /open in canvas/i })).toBeVisible();
  });
});
