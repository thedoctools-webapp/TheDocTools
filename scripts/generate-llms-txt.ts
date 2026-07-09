/**
 * Wave S7 | Regenerate public/llms.txt + public/llms-full.txt from registry.
 *
 * Run: `bun scripts/generate-llms-txt.ts` (or wire into build step).
 * Deterministic output; safe to commit.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildLlmsTxt, buildLlmsFullTxt } from "../src/seo/aiReadiness";

const publicDir = join(process.cwd(), "public");

writeFileSync(join(publicDir, "llms.txt"), buildLlmsTxt(), "utf8");
writeFileSync(join(publicDir, "llms-full.txt"), buildLlmsFullTxt(), "utf8");

// eslint-disable-next-line no-console
console.log("llms.txt + llms-full.txt regenerated from registry.");
