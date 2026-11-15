// Multi-signer e-sign, shared Cancel button and Image Upscaler output checks.
import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readPageTexts } from "../../src/tools/shared/pdfText";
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

for (const viewport of [{ width: 390, height: 900 }, { width: 1280, height: 900 }]) {
  test(`two people add disclosed signature marks to a 3-page PDF (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/sign-pdf");
    await page.getByLabel("Choose files for Sign PDF").setInputFiles(await threePagePdf());
    await page.getByLabel("Name on signing record").nth(0).fill("Ana Smith");
    await page.getByRole("group", { name: "Signature style for signer 1" }).getByRole("button", { name: "Type signature" }).click();
    await page.getByLabel("Typed signature").nth(0).fill("Ana S.");
    await page.getByLabel("Page").nth(0).selectOption("2");
    await page.getByRole("button", { name: "Add signer" }).click();
    await page.getByLabel("Name on signing record").nth(1).fill("Bob Lee");
    await page.getByRole("group", { name: "Signature style for signer 2" }).getByRole("button", { name: "Type signature" }).click();
    await page.getByLabel("Typed signature").nth(1).fill("Bob L.");
    await page.getByRole("button", { name: "Add signature marks" }).click();
    await expect(page.getByText(/not cryptographically signed/)).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("link", { name: /Download signed_esign-3p\.pdf/ }).click();
    const file = await (await dl).path();
    if (!file) throw new Error("The signed PDF was not downloaded.");
    const bytes = new Uint8Array(fs.readFileSync(file));
    const out = await PDFDocument.load(bytes);
    expect(out.getPageCount()).toBe(4); // 3 source pages + disclosure page
    const text = (await readPageTexts(bytes)).join(" ");
    expect(text).toContain("Ana S.");
    expect(text).toContain("Bob L.");
    expect(text).toContain("not cryptographic digital signatures");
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
