#!/usr/bin/env node
/**
 * Smoke test: opens every tool page against a running dev server, runs the
 * discovery query, and asserts the app rendered without a 404 / error boundary.
 *
 * Usage:
 *   BASE_URL=http://localhost:8080 node scripts/smoke-tools.mjs
 *   BASE_URL=http://localhost:8080 node scripts/smoke-tools.mjs --limit=25
 *
 * Exits non-zero if any tool page shows the 404 branded page, the route error
 * boundary, or emits a console error during load.
 */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.BASE_URL || "http://localhost:8080";
const limitArg = process.argv.find((a) => a.startsWith("--limit="));
const LIMIT = limitArg ? Number(limitArg.split("=")[1]) : Infinity;

function extractRoutes() {
  const app = readFileSync(resolve(__dirname, "../src/App.tsx"), "utf8");
  const re = /path="\/([a-z0-9-]+)"/g;
  const skip = new Set([
    "login",
    "signup",
    "admin",
    "dashboard",
    "settings",
    "checkout",
    "pricing",
    "billing",
    "inbox",
    "notifications",
    "executions",
    "auth",
    "logout",
    "reset-password",
    "verify-email",
    "onboarding",
    "profile",
    "workspace",
    "agents",
  ]);
  const seen = new Set();
  let m;
  while ((m = re.exec(app)) !== null) {
    const slug = m[1];
    if (skip.has(slug)) continue;
    seen.add(slug);
  }
  return [...seen];
}

const routes = extractRoutes().slice(0, LIMIT);
console.log(`[smoke] ${routes.length} tool routes to check against ${BASE_URL}`);

const failures = [];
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
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      const status = resp?.status() ?? 0;
      const body = await page.content();
      const is404 =
        /Tool not found|We couldn't find|Page not found/i.test(body) ||
        /RouteErrorBoundary|Something went wrong/i.test(body);
      const critical = errors.filter(
        (e) => !/favicon|Failed to load resource: the server responded with a status of 401/i.test(e)
      );
      if (status >= 400 || is404 || critical.length > 0) {
        failures.push({ slug, status, is404, errors: critical.slice(0, 3) });
        process.stdout.write("x");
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

if (failures.length > 0) {
  console.error(`\n[smoke] ${failures.length} failing routes:`);
  for (const f of failures.slice(0, 40)) console.error("  -", JSON.stringify(f));
  process.exit(1);
}
console.log(`[smoke] all ${routes.length} tool pages rendered cleanly`);
