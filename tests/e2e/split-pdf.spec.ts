import { test, expect } from "@playwright/test";
import { makeSamplePdf } from "./fixtures/make-pdf";

test("Split PDF: upload → split every page → download triggered", async ({ page }) => {
  const pdfPath = await makeSamplePdf(3, "split-sample.pdf");

  await page.goto("/split-pdf");
  await expect(page.getByRole("heading", { name: /split pdf/i })).toBeVisible();

  // Hidden file input inside FileUploadZone
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles(pdfPath);

  // Options view appears
  await expect(page.getByText(/split mode/i)).toBeVisible({ timeout: 15_000 });

  // Default "Every page" mode → click Split PDF button
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    page.getByRole("button", { name: /^split pdf$/i }).click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/\.(pdf|zip)$/i);
});
