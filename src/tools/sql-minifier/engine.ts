import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { scanSql, type SqlDialect } from "../shared/sqlScan";

export interface SqlMinifyOptions { dialect: SqlDialect }

const NO_SPACE_AFTER = "(,;";
const NO_SPACE_BEFORE = "),;";

/**
 * Removes comments and spare whitespace outside quoted text. Quoted strings, quoted names, PostgreSQL
 * dollar-quoted bodies and executable comments (optimizer hints and MySQL version comments) are copied exactly.
 * Spaces around operators and before "(" are kept because some databases read them differently without one.
 */
export function minifySql(input: string, options: SqlMinifyOptions): string {
  let out = "";
  let pendingSpace = false;
  for (const token of scanSql(input, options.dialect)) {
    if (token.type === "space" || token.type === "lineComment" || token.type === "blockComment") { pendingSpace = true; continue; }
    if (pendingSpace && out && !NO_SPACE_AFTER.includes(out[out.length - 1]) && !NO_SPACE_BEFORE.includes(token.raw[0])) out += " ";
    pendingSpace = false;
    out += token.raw;
  }
  return out;
}

export function run(input: string, options: SqlMinifyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => minifySql(text, { dialect: options?.dialect === "mysql" ? "mysql" : "standard" }), ctx, { working: "Minifying SQL", done: "SQL minified", failed: "Minifying" });
}
