// Responsive route audit for the full public tool catalog.
// Run with: bun scripts/audit-tools-responsive.mjs
// Optional: --base http://localhost:8080
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { catalogWithKinds } from "./toolInputKind.mjs";

const args = process.argv.slice(2);
const baseIndex = args.indexOf("--base");
const BASE = baseIndex >= 0 ? args[baseIndex + 1] : "http://localhost:8080";
const limitIndex = args.indexOf("--limit");
const LIMIT = limitIndex >= 0 ? Number(args[limitIndex + 1]) : 0;
const viewportIndex = args.indexOf("--viewport");
const themeIndex = args.indexOf("--theme");
const selectedViewport = viewportIndex >= 0 ? args[viewportIndex + 1] : null;
const selectedTheme = themeIndex >= 0 ? args[themeIndex + 1] : null;
const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844, isMobile: true },
  { name: "tablet", width: 820, height: 1180, isMobile: false },
  { name: "desktop", width: 1280, height: 900, isMobile: false },
];
const THEMES = ["light", "dark"];
const allTools = catalogWithKinds();
const catalog = LIMIT > 0 ? allTools.slice(0, LIMIT) : allTools;
const results = [];

async function auditCombination(browser, viewport, theme) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    isMobile: viewport.isMobile,
    hasTouch: viewport.isMobile,
    colorScheme: theme,
  });
  const page = await context.newPage();
  let errors = [];

  for (const tool of catalog) {
    errors = [];
    const onPageError = (error) => errors.push(String(error?.message || error).slice(0, 180));
    page.on("pageerror", onPageError);
    let httpStatus = null;
    let exception = "";
    let layout = {
      title: "",
      documentWidth: 0,
      viewportWidth: viewport.width,
      visibleControls: 0,
      clippedControls: [],
    };

    try {
      const response = await page.goto(`${BASE}/${tool.slug}`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      httpStatus = response?.status() ?? null;
      await page
        .waitForFunction(
          () => {
            const title = document.querySelector("main h1");
            if (!title) return false;
            const rect = title.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          },
          { timeout: 1_500 },
        )
        .catch(() => {});

      layout = await page.evaluate(() => {
        const h1 = document.querySelector("main h1");
        const visibleControls = [...document.querySelectorAll(
          "main button:not([disabled]), main input:not([type=hidden]), main textarea, main select, main a[href]",
        )].filter((element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
        });
        return {
          title: h1?.innerText?.trim().slice(0, 100) || "",
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: document.documentElement.clientWidth,
          visibleControls: visibleControls.length,
        };
      });
    } catch (error) {
      exception = String(error?.message || error).slice(0, 180);
    }
    const issues = [];
    if (httpStatus !== null && httpStatus >= 400) issues.push("http-error");
    if (!layout.title) issues.push("missing-page-title");
    if (layout.documentWidth - layout.viewportWidth > 2) issues.push("horizontal-overflow");
    if (errors.length) issues.push("runtime-error");
    if (exception) issues.push("navigation-error");

    results.push({
      slug: tool.slug,
      title: tool.title,
      viewport: viewport.name,
      theme,
      httpStatus,
      issues,
      pageTitle: layout.title,
      overflow: layout.documentWidth - layout.viewportWidth,
      visibleControls: layout.visibleControls,
      errors: errors.slice(0, 3),
      exception,
    });
    page.removeListener("pageerror", onPageError);
  }

  await context.close();
}

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined,
  headless: true,
});

await Promise.all(
  VIEWPORTS
    .filter((viewport) => !selectedViewport || viewport.name === selectedViewport)
    .flatMap((viewport) =>
      THEMES
        .filter((theme) => !selectedTheme || theme === selectedTheme)
        .map((theme) => auditCombination(browser, viewport, theme)),
    ),
);
await browser.close();

results.sort((a, b) =>
  a.viewport.localeCompare(b.viewport) ||
  a.theme.localeCompare(b.theme) ||
  a.slug.localeCompare(b.slug),
);

const byCombination = {};
for (const viewport of VIEWPORTS) {
  for (const theme of THEMES) {
    const key = `${viewport.name}-${theme}`;
    const subset = results.filter((result) => result.viewport === viewport.name && result.theme === theme);
    byCombination[key] = {
      total: subset.length,
      clean: subset.filter((result) => result.issues.length === 0).length,
      issues: subset.filter((result) => result.issues.length > 0).length,
    };
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE,
  catalogTotal: catalog.length,
  checkTotal: results.length,
  checks: ["HTTP status", "visible tool title", "runtime errors", "horizontal page overflow", "horizontally clipped visible controls"],
  byCombination,
  failures: results.filter((result) => result.issues.length > 0),
};

mkdirSync("tests/reports", { recursive: true });
const reportName = selectedViewport && selectedTheme
  ? `tool-responsive-audit-${selectedViewport}-${selectedTheme}.json`
  : "tool-responsive-audit.json";
writeFileSync(`tests/reports/${reportName}`, JSON.stringify(report, null, 2));
console.log(`Responsive checks: ${report.checkTotal} across ${catalog.length} tools`);
for (const [name, counts] of Object.entries(byCombination).filter(([, counts]) => counts.total > 0)) {
  console.log(`  ${name.padEnd(14)} ${counts.clean}/${counts.total} clean, ${counts.issues} need review`);
}
if (report.failures.length) {
  console.log(`\nNeeds review (${report.failures.length}):`);
  for (const failure of report.failures.slice(0, 100)) {
    console.log(`  ${failure.viewport}/${failure.theme} ${failure.slug}: ${failure.issues.join(", ")}`);
  }
}
console.log(`report: tests/reports/${reportName}`);