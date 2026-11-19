// Per-tool functional audit: opens every catalog tool, feeds it a realistic
// input, and checks a real result appears with no page errors.
//
//   bun scripts/audit-tools-functional.mjs                 # all 381 tools
//   bun scripts/audit-tools-functional.mjs --limit 20
//   bun scripts/audit-tools-functional.mjs --slug merge-pdf --slug word-counter
//   bun scripts/audit-tools-functional.mjs --mobile
//
// Writes tests/reports/tool-audit.json and prints a summary.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { catalogWithKinds, FIXTURES } from "./toolInputKind.mjs";

const args = process.argv.slice(2);
const flag = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? def : args[i + 1];
};
const has = (name) => args.includes(`--${name}`);
const slugs = args.reduce((acc, a, i) => (a === "--slug" ? [...acc, args[i + 1]] : acc), []);

const BASE = flag("base", "http://localhost:8080");
const MOBILE = has("mobile");
const TABLET = has("tablet");
const DARK = has("dark");
const WORKERS = Number(flag("workers", 4));
const LIMIT = Number(flag("limit", 0));
const SETTLE = Number(flag("settle", 4500));

const TEXT_SAMPLES = {
  json: '{"b":2,"a":[1,2,3]}',
  xml: "<root><item>one</item></root>",
  csv: "name,qty\nWidget,2\nGadget,5",
  text: "The quick brown fox jumps over the lazy dog.\nThe quick brown fox jumps over the lazy dog.\nAnother line.",
};

let catalog = catalogWithKinds();
if (slugs.length) catalog = catalog.filter((t) => slugs.includes(t.slug));
if (LIMIT) catalog = catalog.slice(0, LIMIT);

const IGNORED_ERRORS = [/ResizeObserver/i, /Failed to fetch/i, /NetworkError/i, /Load failed/i];

async function auditTool(context, tool) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    const m = String(e?.message || e);
    if (!IGNORED_ERRORS.some((r) => r.test(m))) errors.push(m.slice(0, 160));
  });
  const res = { slug: tool.slug, title: tool.title, category: tool.category, kind: tool.kind, status: "unknown", detail: "", errors: [] };
  try {
    const resp = await page.goto(`${BASE}/${tool.slug}`, { waitUntil: "domcontentloaded", timeout: 30_000 });
    if (resp && resp.status() >= 400) {
      res.status = "http-error";
      res.detail = `HTTP ${resp.status()}`;
      return finish();
    }
    await page.waitForTimeout(1600);

    const body = async () => {
      const main = page.locator("main");
      return ((await main.count()) ? await main.first().innerText() : await page.innerText("body")).toLowerCase();
    };

    if ((await body()).includes("something went wrong on this page")) {
      res.status = "crash";
      res.detail = "route error boundary";
      return finish();
    }

    const fileInput = page.locator("input[type=file]");
    const textarea = page.locator("textarea");
    const textInput = page.locator('input[type="text"], input[type="url"], input:not([type])');

    let fed = "none";
    if (await fileInput.count()) {
      const fixture = path.resolve(FIXTURES[tool.kind] || FIXTURES.pdf);
      await fileInput.first().setInputFiles(fixture);
      fed = `file:${tool.kind}`;
    } else if (await textarea.count()) {
      await textarea.first().fill(TEXT_SAMPLES[tool.kind] || TEXT_SAMPLES.text);
      await textarea.first().press("Space");
      fed = "textarea";
    } else if (await textInput.count()) {
      await textInput.first().fill("DocTools sample 42");
      fed = "input";
    } else {
      // Calculators, converters and generators: numeric fields, sliders,
      // dropdowns or a plain "Generate" button.
      const numberInput = page.locator('input[type="number"]');
      const range = page.locator('input[type="range"], [role="slider"]');
      const generate = page.locator(
        'button:has-text("Generate"), button:has-text("Calculate"), button:has-text("Convert"), button:has-text("Create")'
      );
      if (await numberInput.count()) {
        const n = Math.min(await numberInput.count(), 3);
        for (let i = 0; i < n; i++) await numberInput.nth(i).fill(String(12 + i * 7));
        fed = "number";
      } else if (await range.count()) {
        await range.first().focus();
        await page.keyboard.press("ArrowRight");
        fed = "slider";
      } else if (await generate.count()) {
        fed = "button";
      }
      if (fed !== "none" && (await generate.count())) {
        await generate.first().click({ trial: false }).catch(() => {});
      }
    }
    res.fed = fed;

    await page.waitForTimeout(SETTLE);
    const after = await body();

    if (after.includes("something went wrong on this page")) {
      res.status = "crash";
      res.detail = "crashed after input";
      return finish();
    }

    const hasDownload =
      after.includes("download") ||
      (await page.locator('a[download], button:has-text("Download"), button:has-text("Save")').count()) > 0;
    const hasCopy = (await page.locator('button:has-text("Copy")').count()) > 0;
    const hasCanvas = (await page.locator("canvas").count()) > 0;
    const hasOutput =
      (await textarea.count()) > 1 ||
      (await page.locator("pre, code, table").count()) > 0 ||
      (await page.locator('[data-tool-output], [data-result]').count()) > 0;
    const looksBroken = /failed to|could not|unsupported file|invalid file|error:/.test(after);

    if (fed === "none" && (hasCopy || hasCanvas || hasOutput)) {
      // Preset-driven tools (pick a preset, copy the result) and capture tools
      // have no field to type into but still show a usable result.
      res.status = "ok-preset";
      res.detail = [hasCopy && "copy", hasCanvas && "canvas", hasOutput && "output"].filter(Boolean).join("+");
    } else if (fed === "none") {
      res.status = "no-input";
      res.detail = "no file, textarea or text field on the page";
    } else if (looksBroken && !hasDownload) {
      res.status = "input-rejected";
      res.detail = after.split("\n").find((l) => /failed to|could not|unsupported|invalid|error:/.test(l))?.slice(0, 120) || "";
    } else if (hasDownload || hasCopy || hasCanvas || hasOutput) {
      res.status = "ok";
      res.detail = [hasDownload && "download", hasCopy && "copy", hasCanvas && "canvas", hasOutput && "output"].filter(Boolean).join("+");
    } else {
      res.status = "no-result";
      res.detail = "input accepted but no visible output";
    }
  } catch (e) {
    res.status = "exception";
    res.detail = String(e?.message || e).slice(0, 160);
  }
  return finish();

  function finish() {
    res.errors = errors.slice(0, 3);
    if (res.status === "ok" && errors.length) res.status = "ok-with-errors";
    return page.close().then(() => res);
  }
}

const queue = [...catalog];
const results = [];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined });

async function worker(id) {
  const context = await browser.newContext({
    viewport: MOBILE ? { width: 390, height: 844 } : TABLET ? { width: 820, height: 1180 } : { width: 1280, height: 1800 },
    colorScheme: DARK ? "dark" : "light",
    ...(MOBILE ? { isMobile: true, hasTouch: true } : {}),
  });
  while (queue.length) {
    const tool = queue.shift();
    const r = await auditTool(context, tool);
    results.push(r);
    const mark = r.status === "ok" ? "." : r.status === "ok-with-errors" ? "!" : "x";
    process.stdout.write(mark);
    if (results.length % 80 === 0) process.stdout.write(` ${results.length}/${catalog.length}\n`);
  }
  await context.close();
}

await Promise.all([...Array(WORKERS)].map((_, i) => worker(i)));
await browser.close();

results.sort((a, b) => a.slug.localeCompare(b.slug));
const byStatus = results.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});
mkdirSync("tests/reports", { recursive: true });
writeFileSync(
  "tests/reports/tool-audit.json",
  JSON.stringify({ generatedAt: new Date().toISOString(), viewport: MOBILE ? "mobile" : TABLET ? "tablet" : "desktop", theme: DARK ? "dark" : "light", total: results.length, byStatus, results }, null, 2)
);

console.log(`\n\nTools audited: ${results.length} (${MOBILE ? "mobile" : TABLET ? "tablet" : "desktop"}, ${DARK ? "dark" : "light"})`);
for (const [k, v] of Object.entries(byStatus).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(18)} ${v}`);
const bad = results.filter((r) => !r.status.startsWith("ok"));
if (bad.length) {
  console.log(`\nNeeds attention (${bad.length}):`);
  for (const r of bad) console.log(`  ${r.slug.padEnd(34)} ${r.status.padEnd(16)} ${r.detail}${r.errors.length ? ` | ${r.errors[0]}` : ""}`);
}
console.log("\nreport: tests/reports/tool-audit.json");
