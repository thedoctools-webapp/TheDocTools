// Multi-signer e-sign, shared Cancel button and Image Upscaler output checks.
import { test, expect, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

const PNG = path.resolve("tests/fixtures/sample.png");

async function threePagePdf() {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 3; i++) doc.addPage([595, 842]);
  const p = path.join(os.tmpdir(), "esign-3p.pdf");
  fs.writeFileSync(p, await doc.save());
  return p;
}

async function drawSignature(page: Page) {
  const pad = page.getByLabel("Signature drawing area");
  await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 40);
  await page.mouse.down();
  for (let i = 0; i < 8; i++) await page.mouse.move(box.x + 30 + i * 25, box.y + 50 + (i % 3) * 15);
  await page.mouse.up();
}

for (const viewport of [{ width: 390, height: 900 }, { width: 1280, height: 900 }]) {
  test(`two signers sign a 3-page PDF (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/sign-pdf");
    await page.setInputFiles("input[type=file]", await threePagePdf());
    await page.getByLabel("Signer 1 name").fill("Ana Smith");
    await page.getByRole("button", { name: "Add signer" }).click();
    await page.getByLabel("Signer 2 name").fill("Bob Lee");
    await page.getByRole("button", { name: "Start signing" }).click();
    await drawSignature(page);
    await page.getByRole("button", { name: "Sign and pass to next" }).click();
    await drawSignature(page);
    await page.getByRole("button", { name: "Finish and create PDF" }).click();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download" }).first().click();
    const file = await (await dl).path();
    const out = await PDFDocument.load(fs.readFileSync(file!));
    expect(out.getPageCount()).toBe(4); // 3 pages + signing summary
    expect(errors).toEqual([]);
  });
}

test("Image Upscaler doubles the image size", async ({ page }) => {
  await page.goto("/image-upscaler");
  await page.setInputFiles("input[type=file]", PNG);
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).first().click();
  const buf = fs.readFileSync((await (await dl).path())!);
  // PNG width/height live at bytes 16-23 of the IHDR chunk.
  const w = buf.readUInt32BE(16);
  const src = fs.readFileSync(PNG).readUInt32BE(16);
  expect(w).toBe(src * 2);
});

test("Cancel returns to the upload screen", async ({ page }) => {
  await page.goto("/image-upscaler");
  await page.getByRole("button", { name: "4x" }).click();
  await page.setInputFiles("input[type=file]", Array(8).fill(PNG));
  await page.getByRole("button", { name: "Cancel" }).click({ timeout: 20_000 });
  await expect(page.locator("input[type=file]")).toHaveCount(1);
});
