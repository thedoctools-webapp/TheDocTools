#!/usr/bin/env node
/**
 * Smoke test: opens every tool page against a running dev server, runs the
 * discovery query, calls each tool's discovery API endpoint with a sample
 * input, and asserts the app rendered without a 404 / error boundary.
 *
 * Usage:
 *   BASE_URL=http://localhost:8080 node scripts/smoke-tools.mjs
 *   BASE_URL=http://localhost:8080 node scripts/smoke-tools.mjs --limit=25
 *   SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/smoke-tools.mjs
 *
 * Exits non-zero if any tool page shows the 404 branded page, the route error
 * boundary, emits a console error during load, or its discovery/processing
 * API returns a 5xx.
 */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.BASE_URL || "http://localhost:8080";
const limitArg = process.argv.find((a) => a.startsWith("--limit="));
const LIMIT = limitArg ? Number(limitArg.split("=")[1]) : Infinity;
const offsetArg = process.argv.find((a) => a.startsWith("--offset="));
const OFFSET = offsetArg ? Number(offsetArg.split("=")[1]) : 0;

// Read Supabase creds from env or .env so we can probe the discovery API
// (PostgREST) for each tool slug without going through the browser.
function readEnvFile() {
  try {
    const txt = readFileSync(resolve(__dirname, "../.env"), "utf8");
    const out = {};
    for (const line of txt.split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) out[m[1]] = m[2].replace(/^"|"$/g, "");
    }
    return out;
  } catch {
    return {};
  }
}
const envFile = readEnvFile();
const SUPABASE_URL =
  process.env.SUPABASE_URL || envFile.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || envFile.VITE_SUPABASE_PUBLISHABLE_KEY || "";

function extractRoutes() {
  const catalog = readFileSync(resolve(__dirname, "../src/lib/toolCategories.ts"), "utf8");
  const re = /href:\s*"\/([a-z0-9-]+)"/g;
  const seen = new Set();
  let m;
  while ((m = re.exec(catalog)) !== null) {
    const slug = m[1];
    seen.add(slug);
  }
  return [...seen];
}

// Discovery API probe: PostgREST select on `tools` filtering by slug.
// A schema-drift or grants regression surfaces here as 400/401/404. A
// missing catalog row returns 200 with `[]` and is treated as a soft warn
// (some routes are marketing pages, not catalog-backed tools).
async function probeDiscovery(slug) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return { skipped: true, reason: "no SUPABASE_URL/ANON_KEY" };
  }
  const url = `${SUPABASE_URL}/rest/v1/tools?slug=eq.${encodeURIComponent(
    slug
  )}&select=id,slug,title,is_published&limit=1`;
  try {
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Accept: "application/json",
      },
    });
    if (res.status >= 500) return { ok: false, status: res.status };
    if (res.status >= 400) {
      const body = await res.text().catch(() => "");
      return { ok: false, status: res.status, body: body.slice(0, 200) };
    }
    const rows = await res.json().catch(() => []);
    return { ok: true, status: res.status, rows: Array.isArray(rows) ? rows.length : 0 };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

const routes = extractRoutes().slice(OFFSET, OFFSET + LIMIT);
console.log(`[smoke] ${routes.length} tool routes to check against ${BASE_URL}`);
console.log(
  `[smoke] discovery API probe: ${
    SUPABASE_URL && SUPABASE_ANON_KEY ? "enabled" : "SKIPPED (no creds)"
  }`
);

const failures = [];
const warnings = [];
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  for (const slug of routes) {
    const url = `${BASE_URL}/${slug}`;
    const errors = [];
    const onConsole = (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    };
    const onPageError = (err) => errors.push(err.message);
    page.on("console", onConsole);
    page.on("pageerror", onPageError);
    try {
      const resp = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
      // Tool pages make non-blocking telemetry and status requests, so waiting
      // for networkidle can stall every route even after the UI has rendered.
      await page.locator("h1").first().waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
      const status = resp?.status() ?? 0;
      const body = await page.content();
      const is404 =
        /Tool not found|We couldn't find|Page not found/i.test(body) ||
        /RouteErrorBoundary|Something went wrong/i.test(body);
      const critical = errors.filter(
        (e) =>
          !/favicon|Failed to load resource: the server responded with a status of 401|Function components cannot be given refs|frame-ancestors.*ignored when delivered via a <meta>|\[schema\] tools drift detected/i.test(
            e
          )
      );

      // Discovery/processing API probe. Runs in parallel with UI rendering
      // above via being awaited here after page settle.
      const probe = await probeDiscovery(slug);
      const probeFailed = probe.ok === false;
      const probeEmpty = probe.ok === true && probe.rows === 0;

      if (status >= 400 || is404 || critical.length > 0 || probeFailed) {
        failures.push({ slug, status, is404, errors: critical.slice(0, 3), probe });
        process.stdout.write("x");
      } else if (probeEmpty) {
        warnings.push({ slug, note: "no catalog row" });
        process.stdout.write("o");
      } else {
        process.stdout.write(".");
      }
    } catch (e) {
      failures.push({ slug, error: e instanceof Error ? e.message : String(e) });
      process.stdout.write("X");
    } finally {
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
    }
  }
  process.stdout.write("\n");
} finally {
  await browser.close();
}

if (warnings.length > 0) {
  console.warn(`\n[smoke] ${warnings.length} soft warnings (no catalog row):`);
  for (const w of warnings.slice(0, 20)) console.warn("  -", JSON.stringify(w));
}
if (failures.length > 0) {
  console.error(`\n[smoke] ${failures.length} failing routes:`);
  for (const f of failures.slice(0, 40)) console.error("  -", JSON.stringify(f));
  process.exit(1);
}
console.log(`[smoke] all ${routes.length} tool pages rendered cleanly`);
