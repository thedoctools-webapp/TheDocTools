import { test, expect } from "@playwright/test";

// E2E smoke: unauthenticated calls to the Execution Engine are rejected,
// and the health probe stays public.
test.describe("Execution Engine API", () => {
  const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:8080";

  test("health endpoint is public", async ({ request }) => {
    const supaUrl = process.env.VITE_SUPABASE_URL;
    if (!supaUrl) test.skip(true, "VITE_SUPABASE_URL not set");
    const r = await request.get(`${supaUrl}/functions/v1/execution-run/health`, {
      headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "" },
    });
    expect(r.status()).toBe(200);
    const body = await r.json();
    expect(body.service).toBe("execution-engine");
    expect(body.status).toBe("ok");
  });

  test("create requires auth", async ({ request }) => {
    const supaUrl = process.env.VITE_SUPABASE_URL;
    if (!supaUrl) test.skip(true, "VITE_SUPABASE_URL not set");
    const r = await request.post(`${supaUrl}/functions/v1/execution-run/v1/executions`, {
      headers: {
        apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "",
        "content-type": "application/json",
      },
      data: { tool_slug: "ai-summarize", params: { text: "hi" } },
    });
    expect([401, 403]).toContain(r.status());
  });

  test("landing page still reachable during rollout", async ({ page }) => {
    await page.goto(base);
    await expect(page).toHaveTitle(/./);
  });
});
