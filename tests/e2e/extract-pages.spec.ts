import { test, expect } from "@playwright/test";
import { makeSamplePdf } from "./fixtures/make-pdf";

test("Extract Pages: upload → select page 1 → extract → click Download → download triggered", async ({ page }) => {
  const pdfPath = await makeSamplePdf(3, "extract-sample.pdf");

  await page.goto("/extract-pages");
  await expect(page.getByRole("heading", { name: /extract pages/i })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles(pdfPath);

  // Wait for the select-pages view + at least one rendered thumbnail (alt="Page 1")
  await expect(page.getByText(/click pages to extract/i)).toBeVisible({ timeout: 20_000 });
  // Thumbnail button accessible name is derived from img alt ("Page 1") + label text ("1")
  const page1Thumb = page.getByRole("button", { name: /Page 1\b/ }).first();
  await expect(page1Thumb).toBeVisible({ timeout: 30_000 });
  await page1Thumb.click();

  // Extract button becomes enabled with the selected count
  const extractBtn = page.getByRole("button", { name: /^extract \d+ page/i });
  await expect(extractBtn).toBeEnabled();
  await extractBtn.click();

  // Success screen shows a Download button
  const downloadBtn = page.getByRole("button", { name: /^download$/i });
  await expect(downloadBtn).toBeVisible({ timeout: 30_000 });

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    downloadBtn.click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/^extracted_.*\.pdf$/i);
});
