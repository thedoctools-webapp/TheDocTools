// Bun is already the project's package/runtime tool; this needs no dependency.
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { outsideServicesSentence } from "../src/tools/registry";
// Keep the bundle beneath the project root so Bun can resolve external packages
// such as React from the generated entry point at runtime.
const dir = mkdtempSync(join(process.cwd(), ".doctools-static-"));
try {
  const result = await Bun.build({
    entrypoints: ["scripts/static-marketing-entry.tsx"], outdir: dir, target: "bun", format: "esm",
    external: ["react", "react-dom/server", "react/jsx-runtime", "react-router-dom"],
    plugins: [{ name: "static-marketing-content", setup(build) {
      build.onResolve({ filter: /^@\/tools\/registry$/ }, () => ({ path: "privacy", namespace: "static-privacy" }));
      build.onLoad({ filter: /.*/, namespace: "static-privacy" }, () => ({ loader: "js", contents: `export const outsideServicesSentence = () => ${JSON.stringify(outsideServicesSentence())};` }));
      build.onResolve({ filter: /^@\/components\/marketing\/MarketingPage$/ }, () => ({ path: "page", namespace: "static-page" }));
      build.onLoad({ filter: /.*/, namespace: "static-page" }, () => ({ loader: "tsx", contents:
        `export default function MarketingPage({eyebrow,heading,subheading,children}) {return <main>{eyebrow && <p>{eyebrow}</p>}<h1>{heading}</h1>{subheading && <p>{subheading}</p>}{children}</main>}` }));
    } }],
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
  const pages = (await import(result.outputs[0].path)).default;
  console.log(JSON.stringify(pages));
} finally { rmSync(dir, { recursive: true, force: true }); }