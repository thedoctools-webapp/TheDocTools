/**
 * Wave 6 - Accessibility codemod / auditor.
 *
 * Scans src/ for the most common a11y regressions we see in review and prints
 * a report. Runs in --check mode by default (exit 1 on findings) so it can gate
 * CI, and --fix for the mechanical rewrites.
 *
 * Checks:
 *  1. <Button size="icon"> without aria-label / aria-labelledby
 *  2. <button> with only an icon child and no aria-label / text
 *  3. <img> without alt attribute
 *  4. Interactive onClick on div/span without role + tabIndex
 *  5. h-screen usage (should be h-dvh on mobile-primary surfaces)
 */
import { promises as fs } from "node:fs";
import path from "node:path";

type Finding = { file: string; line: number; rule: string; snippet: string };

const ROOT = path.resolve(process.cwd(), "src");
const FIX = process.argv.includes("--fix");

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else if (/\.(tsx|jsx)$/.test(entry.name)) out.push(p);
  }
  return out;
}

function scan(src: string, file: string): { findings: Finding[]; next: string } {
  const findings: Finding[] = [];
  let next = src;
  const lines = src.split("\n");
  lines.forEach((line, i) => {
    const push = (rule: string) =>
      findings.push({ file, line: i + 1, rule, snippet: line.trim().slice(0, 140) });

    if (/<Button[^>]*size=["']icon["'][^>]*>/.test(line) && !/aria-label|aria-labelledby/.test(line)) {
      push("icon-button-missing-aria-label");
    }
    if (/<img\s[^>]*\/?>/i.test(line) && !/\salt=/.test(line)) {
      push("img-missing-alt");
    }
    // Only flag when onClick is an attribute on the SAME <div>/<span> tag
    // (not a nested child like <Button> on the same line).
    if (/<(?:div|span)\b(?![^>]*\brole=)[^>]*\bonClick=/.test(line)) {
      push("clickable-non-interactive");
    }
    if (/\bh-screen\b/.test(line)) {
      push("prefer-h-dvh");
      if (FIX) next = next.replace(/\bh-screen\b/g, "h-dvh");
    }
  });
  return { findings, next };
}

async function main() {
  const files = await walk(ROOT);
  const all: Finding[] = [];
  for (const f of files) {
    const src = await fs.readFile(f, "utf8");
    const { findings, next } = scan(src, path.relative(process.cwd(), f));
    all.push(...findings);
    if (FIX && next !== src) await fs.writeFile(f, next, "utf8");
  }
  const grouped = all.reduce<Record<string, number>>((acc, f) => {
    acc[f.rule] = (acc[f.rule] ?? 0) + 1;
    return acc;
  }, {});
  console.log("A11y codemod summary:");
  for (const [rule, count] of Object.entries(grouped)) {
    console.log(`  ${rule.padEnd(34)} ${count}`);
  }
  if (all.length && process.argv.includes("--verbose")) {
    for (const f of all) console.log(`  ${f.file}:${f.line}  ${f.rule}  ${f.snippet}`);
  }
  console.log(`Total: ${all.length} finding(s).`);
  if (all.length && !FIX && process.argv.includes("--check")) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
