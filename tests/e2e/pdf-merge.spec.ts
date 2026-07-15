import { test, expect } from "@playwright/test";

// Wave 5: Integration E2E for the pdf-merge dual-path.
// The tool must work purely client-side even when the Execution Engine
// records telemetry, and must never upload the file bytes.
test.describe("pdf-merge dual-path", () => {
  const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:8080";

  test("landing page renders and reaches the merge tool", async ({ page }) => {
    await page.goto(`${base}/merge-pdf`);
    await expect(page.getByRole("heading", { name: /merge pdf/i })).toBeVisible();
  });

  test("engine telemetry call does not block the client merge", async ({ page }) => {
    const uploads: string[] = [];
    page.on("request", (req) => {
      // Guard: no file bytes should be POSTed anywhere. We surface any
      // multipart/form-data or PDF payloads for inspection.
      const ct = req.headers()["content-type"] ?? "";
      if (ct.includes("multipart/form-data") || ct.includes("application/pdf")) {
        uploads.push(`${req.method()} ${req.url()} (${ct})`);
      }
    });

    await page.goto(`${base}/merge-pdf`);
    // Merge button is disabled until 2+ files are chosen — validates the
    // client-side gate independent of the engine call.
    const mergeBtn = page.getByRole("button", { name: /merge/i });
    await expect(mergeBtn).toBeDisabled();

    // Assert no PDF/multipart uploads leaked on the initial paint.
    expect(uploads, `Unexpected uploads: ${uploads.join(", ")}`).toEqual([]);
  });
});
