import { test, expect } from "@playwright/test";
import { makeSamplePdf } from "./fixtures/make-pdf";

test("Extract Pages: upload → select page 1 → extract → download triggered", async ({ page }) => {
  const pdfPath = await makeSamplePdf(3, "extract-sample.pdf");

  await page.goto("/extract-pages");
  await expect(page.getByRole("heading", { name: /extract pages/i })).toBeVisible();

  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles(pdfPath);

  // Wait for the thumbnail grid to render
  await expect(page.getByText(/click pages to extract/i)).toBeVisible({ timeout: 20_000 });

  // Select first page thumbnail (buttons within the grid)
  const thumbs = page.locator('[data-page-index], button:has(canvas)');
  await thumbs.first().click();

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    page.getByRole("button", { name: /^extract \d+ page/i }).click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/^extracted_.*\.pdf$/i);
});
