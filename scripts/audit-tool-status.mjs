#!/usr/bin/env bun
// Regenerates docs/TOOL_STATUS.md from the live catalog (src/lib/toolCategories.ts),
// the router (src/App.tsx) and static analysis of each tool page. Read-only on tool code.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const exists = (p) => fs.existsSync(path.join(ROOT, p));

// ---------- framework versions ----------
const pkg = JSON.parse(read("package.json"));
const installedVersion = (name) => {
  try { return JSON.parse(read(`node_modules/${name}/package.json`)).version; } catch { return "not installed"; }
};
const dirSize = (dir) => {
  let total = 0;
  const walk = (d) => {
    let entries; try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else { try { total += fs.statSync(p).size; } catch {} }
    }
  };
  walk(dir);
  return total;
};
const kb = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);

// ---------- catalog ----------
const catSrc = read("src/lib/toolCategories.ts");
const catalog = [];
for (const m of catSrc.matchAll(/\{\s*title:\s*"([^"]+)"[^}]*?href:\s*"([^"]+)"/g)) {
  if (!catalog.some((t) => t.href === m[2])) catalog.push({ title: m[1], href: m[2] });
}

// ---------- router ----------
const app = read("src/App.tsx");
const lazyMap = {};
for (const m of app.matchAll(/const (\w+) = lazy\(\(\) => import\("\.\/([^"]+)"\)\.then/g)) lazyMap[m[1]] = `src/${m[2]}`;
for (const m of app.matchAll(/const (\w+) = lazy\(\(\) => import\("\.\/([^"]+)"\)\)/g)) lazyMap[m[1]] = `src/${m[2]}`;
for (const m of app.matchAll(/import (\w+) from "\.\/(pages\/[^"]+)"/g)) lazyMap[m[1]] = `src/${m[2]}`;
const routes = {};
for (const m of app.matchAll(/<Route path="([^"]+)" element=\{<(\w+)([^>]*)\/?>/g)) {
  routes[m[1]] = m[2] === "Navigate" ? { redirect: (m[3].match(/to="([^"]+)"/) || [])[1] || "?" } : { component: m[2] };
}
// Tools on the src/tools/<slug>/ pattern are routed from src/tools/registry.ts.
for (const m of read("src/tools/registry.ts").matchAll(/import\("\.\/([\w-]+)\/Tool"\)/g)) {
  routes[`/${m[1]}`] = { file: `src/tools/${m[1]}/Tool.tsx` };
}
const resolveFile = (base) => {
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) if (exists(base + ext)) return base + ext;
  return exists(base) ? base : null;
};

// ---------- libraries that indicate real processing ----------
const LIBS = ["pdf-lib", "@pdfsmaller/pdf-encrypt", "@pdfsmaller/pdf-decrypt", "pdfjs-dist", "jspdf", "tesseract.js", "jszip", "xlsx", "exceljs", "mammoth", "docx",
  "heic2any", "browser-image-compression", "@imgly/background-removal", "qrcode", "jsqr", "crypto-js", "spark-md5",
  "marked", "turndown", "papaparse", "ffmpeg", "@ffmpeg/ffmpeg", "html2canvas", "fabric", "pica", "js-yaml", "diff",
  "sql-formatter", "prettier", "jsbarcode", "upng-js", "gifenc", "exifr", "piexifjs", "pptxgenjs"];

const importsOf = (src) => [...src.matchAll(/from\s+"([^"]+)"|import\(\s*"([^"]+)"\s*\)/g)].map((m) => m[1] || m[2]);
const localFile = (spec, fromFile) => {
  let base;
  if (spec.startsWith("@/")) base = "src/" + spec.slice(2);
  else if (spec.startsWith(".")) base = path.join(path.dirname(fromFile), spec);
  else return null;
  return resolveFile(base);
};

// Follow local imports up to depth 2 inside tool engines (components/tool, lib, hooks, pages)
function analyse(file) {
  const seen = new Set();
  const libs = new Set();
  let text = "";
  const visit = (f, depth) => {
    if (!f || seen.has(f) || depth > 3) return;
    seen.add(f);
    const src = read(f);
    text += "\n" + src;
    for (const spec of importsOf(src)) {
      const lib = LIBS.find((l) => spec === l || spec.startsWith(l + "/"));
      if (lib) libs.add(lib);
      const lf = localFile(spec, f);
      if (lf && /src\/(components|lib|pages|workers|hooks|tools)\//.test(lf) && !/components\/(ui|layout|seo|landing)\/|ToolPageLayout|ToolPageShell|toolCategories|seoConfig/.test(lf)) visit(lf, depth + 1);
    }
    if (/new Worker|workers\//.test(src)) libs.add("web worker");
    if (/getContext\(["']2d["']\)|OffscreenCanvas/.test(src)) libs.add("canvas");
    if (/crypto\.subtle/.test(src)) libs.add("WebCrypto");
  };
  visit(file, 0);
  return { libs: [...libs], text, files: seen.size, bytes: [...seen].reduce((s, f) => s + fs.statSync(path.join(ROOT, f)).size, 0) };
}

// Output audit results (from scripts/audit-tools-output.mjs), if present
let verified = new Set();
try {
  const rep = JSON.parse(read("tests/reports/tool-output-audit.json"));
  verified = new Set(rep.results.filter((r) => r.status === "pass").map((r) => r.slug));
} catch {}

// Optional real bundle sizes when a build exists with a manifest
let manifest = null;
for (const p of ["dist/.vite/manifest.json", "dist/manifest.json"]) if (exists(p)) { manifest = JSON.parse(read(p)); break; }
const builtSize = (file) => {
  if (!manifest || !manifest[file]) return null;
  const done = new Set(); let total = 0;
  const walk = (k) => { const e = manifest[k]; if (!e || done.has(k)) return; done.add(k);
    try { total += fs.statSync(path.join(ROOT, "dist", e.file)).size; } catch {}
    (e.imports || []).forEach(walk); };
  walk(file);
  return total;
};

const PLACEHOLDER_RX = /coming soon|not yet (implemented|available)|placeholder implementation|todo: implement|mock(ed)? (result|output|data)|fake (result|output)|setTimeout\([^)]*\)\s*;?\s*\/\/\s*simulat/i;
const PARTIAL_RX = /not (cryptographic|real) encryption|metadata[- ]only|cannot (truly|actually)|approximat(e|ion) only|simulated (output|result|conversion)|limited support|text[- ]only (conversion|extraction)/i;

// Manually confirmed limitations that static analysis cannot see.
const KNOWN = {
  "/pdf-to-pdfa": ["partial", "Prepares basic metadata only; does not create or certify ISO PDF/A"],
  "/remove-watermark-pdf": ["partial", "Requires manual region selection; it does not automatically detect or remove watermark objects"],
  "/remove-background-pdf": ["partial", "Requires manual region selection; it does not automatically remove PDF backgrounds"],
  "/replace-text-pdf": ["partial", "Requires manual region selection and adds text over a rasterized page; it does not edit source text objects"],
};
const rows = [];
for (const t of catalog) {
  const r = routes[t.href];
  const row = { name: t.title, route: t.href, status: "real", libs: "-", problems: [], size: "-" };
  if (!r) { row.status = "placeholder"; row.problems.push("No route in App.tsx (404)"); rows.push(row); continue; }
  if (r.redirect) { row.status = "placeholder"; row.problems.push(`Redirects to ${r.redirect} (retired)`); rows.push(row); continue; }
  const file = r.file || lazyMap[r.component] && resolveFile(lazyMap[r.component].replace(/\.tsx?$/, ""));
  if (!file) { row.status = "placeholder"; row.problems.push(`Component ${r.component} file not found`); rows.push(row); continue; }
  const a = analyse(file);
  row.libs = a.libs.length ? a.libs.join(", ") : "native JS";
  const built = builtSize(file);
  row.size = built ? kb(built) : `~${kb(a.bytes)} src`;
  const hasHandler = /onClick|onSubmit|onChange|useToolRun|BatchRunner|handle\w+\s*=|run\w*\(|transform|process\w*\(|const \w+ = (async )?\([^)]*\)\s*(:\s*[\w<>\[\]]+)?\s*=>/.test(a.text);
  if (PLACEHOLDER_RX.test(a.text) || (!hasHandler && a.libs.length === 0)) {
    row.status = "placeholder";
    row.problems.push(hasHandler ? "Placeholder/mock wording in source" : "No processing handler found");
  } else if (PARTIAL_RX.test(a.text)) {
    row.status = "partial";
    row.problems.push("Source documents a functional limitation (see page notice)");
  }
  if (KNOWN[t.href]) { row.status = KNOWN[t.href][0]; row.problems = [KNOWN[t.href][1]]; }
  if (verified.has(t.href.slice(1))) row.problems.push("Output verified by audit");
  rows.push(row);
}

const counts = rows.reduce((c, r) => ((c[r.status] = (c[r.status] || 0) + 1), c), {});
const deps = Object.keys(pkg.dependencies || {}).map((d) => ({ name: d, version: installedVersion(d), size: dirSize(path.join(ROOT, "node_modules", d)) }))
  .sort((a, b) => b.size - a.size);
const routeCount = Object.keys(routes).length;
const redirects = Object.values(routes).filter((r) => r.redirect).length;
const esc = (s) => String(s).replace(/\|/g, "/");

const md = `# Tool status report

Generated by \`npm run audit:tools\` on ${new Date().toISOString()}. Do not edit by hand.

## Stack

| Item | Version |
| --- | --- |
${["react", "react-dom", "react-router-dom", "vite", "typescript", "tailwindcss", "@tanstack/react-query", "@supabase/supabase-js"].map((n) => `| ${n} | ${installedVersion(n)} |`).join("\n")}

## Routing

- Router: react-router-dom \`BrowserRouter\` with a flat \`<Routes>\` table in \`src/App.tsx\`.
- ${routeCount} routes declared, ${redirects} of them are \`<Navigate>\` redirects (retired tools).
- Pages are code-split with \`React.lazy\`; tool cards warm a page on hover/touch/focus via \`src/lib/routePreload.ts\`.

## How tools are registered

1. Catalog entry (title, description, icon, \`href\`, tags) in \`src/lib/toolCategories.ts\` - drives search, cards, sitemap.
2. Route + lazy page in \`src/App.tsx\`.
3. SEO metadata in \`src/lib/seoConfig.ts\`; database \`tools\` table mirrors the catalog for admin CRUD.
4. Look-alike tools share engines (e.g. \`FormatCompressor\`, \`ImageEditTool\`) and the \`ToolModeSwitch\` registry.

## Summary

- Catalog tools: ${rows.length}
- Real: ${counts.real || 0} | Partial: ${counts.partial || 0} | Placeholder: ${counts.placeholder || 0}
- Output-verified by \`scripts/audit-tools-output.mjs\`: ${rows.filter((r) => r.problems.includes("Output verified by audit")).length}
- Bundle size column: ${manifest ? "built chunk + static imports from the Vite manifest" : "no build manifest found, so it shows the source size of the page and its local engine files (approximation)"}.

Classification is static analysis: "placeholder" = no route, redirect, no processing handler, or mock wording; "partial" = the source documents a limitation; otherwise "real".

## Tools

| Tool | Route | Status | Library used | Size | Known problems |
| --- | --- | --- | --- | --- | --- |
${rows.map((r) => `| ${esc(r.name)} | \`${r.route}\` | ${r.status} | ${esc(r.libs)} | ${r.size} | ${esc(r.problems.join("; ") || "-")} |`).join("\n")}

## Installed dependencies (on-disk size)

| Package | Version | Size |
| --- | --- | --- |
${deps.map((d) => `| ${d.name} | ${d.version} | ${kb(d.size)} |`).join("\n")}
`;

fs.mkdirSync(path.join(ROOT, "docs"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "docs/TOOL_STATUS.md"), md);
console.log(`docs/TOOL_STATUS.md written: ${rows.length} tools`, counts);
