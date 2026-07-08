import { test, expect } from "@playwright/test";
import { makeSamplePdf } from "./fixtures/make-pdf";

test("Split PDF: upload → split every page → click Download → download triggered", async ({ page }) => {
  const pdfPath = await makeSamplePdf(3, "split-sample.pdf");

  await page.goto("/split-pdf");
  await expect(page.getByRole("heading", { name: /split pdf/i })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles(pdfPath);

  // Options view appears
  await expect(page.getByText(/split mode/i)).toBeVisible({ timeout: 15_000 });

  // Default "Every page" mode → click Split PDF (starts processing)
  await page.getByRole("button", { name: /^split pdf$/i }).click();

  // Success screen renders a "Download All (N files)" button (3 pages -> DownloadZipResult)
  const downloadBtn = page.getByRole("button", { name: /^download all/i });
  await expect(downloadBtn).toBeVisible({ timeout: 30_000 });

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    downloadBtn.click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/\.(pdf|zip)$/i);
});
