import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { scanSql, type SqlDialect, type SqlToken } from "../shared/sqlScan";

export interface SqlFormatOptions { dialect: SqlDialect; uppercase: boolean }

const KEYWORDS = new Set("SELECT FROM WHERE AND OR NOT IN IS NULL LIKE BETWEEN EXISTS INNER LEFT RIGHT FULL CROSS OUTER JOIN ON USING GROUP ORDER BY HAVING LIMIT OFFSET INSERT INTO VALUES UPDATE SET DELETE CREATE ALTER DROP TABLE UNION ALL INTERSECT EXCEPT WITH AS CASE WHEN THEN ELSE END RETURNING DISTINCT ASC DESC".split(" "));
/** Words that start a clause on a new line. */
const CLAUSE = new Set("SELECT FROM WHERE HAVING LIMIT OFFSET VALUES SET RETURNING UNION INTERSECT EXCEPT JOIN INSERT UPDATE DELETE WITH".split(" "));
const JOIN_PREFIX = new Set(["INNER", "LEFT", "RIGHT", "FULL", "CROSS"]);

type Piece = SqlToken & { spaced: boolean; upper: string };

/**
 * Lays a query out one clause per line. Only word tokens outside quotes are ever upper-cased, and line breaks
 * and spaces are only placed between tokens, so quoted text, comments and operators are never altered.
 */
export function formatSql(input: string, options: SqlFormatOptions): string {
  const pieces: Piece[] = [];
  let spaced = false;
  for (const token of scanSql(input, options.dialect)) {
    if (token.type === "space") { spaced = true; continue; }
    pieces.push({ ...token, spaced, upper: token.type === "word" ? token.raw.toUpperCase() : "" });
    spaced = false;
  }
  const lines: string[] = [];
  let current = "";
  // One entry per open bracket: true when it wraps a sub-query (laid out over lines), false when it stays on one line.
  const brackets: boolean[] = [];
  const depth = () => brackets.filter(Boolean).length;
  const inline = () => brackets.length > 0 && !brackets[brackets.length - 1];
  const flush = () => { if (current.trim()) lines.push(current.trimEnd()); current = ""; };
  const startLine = (extra = 0) => { flush(); current = "  ".repeat(depth() + extra); };
  let keepWithPrevious = false; // the next word continues a multi-word keyword (LEFT JOIN, DELETE FROM)
  let betweenOpen = false;
  let afterLineComment = false;

  pieces.forEach((piece, index) => {
    const previous = pieces[index - 1];
    const next = pieces[index + 1];
    const text = options.uppercase && piece.type === "word" && KEYWORDS.has(piece.upper) ? piece.upper : piece.raw;
    if (afterLineComment) { startLine(1); afterLineComment = false; }
    const add = (value: string) => {
      const glue = !current.trim() ? "" : piece.spaced || ((previous?.type === "word" || previous?.type === "quoted") && (piece.type === "word" || piece.type === "quoted")) ? " " : "";
      current += glue + value;
    };
    if (piece.type === "lineComment") { add(piece.raw); afterLineComment = true; return; }
    if (piece.type === "char" && piece.raw === "(") {
      add("(");
      brackets.push(!inline() && next?.type === "word" && (next.upper === "SELECT" || next.upper === "WITH"));
      return;
    }
    if (piece.type === "char" && piece.raw === ")") {
      const wasQuery = brackets.pop();
      if (wasQuery) { startLine(); current += ")"; } else current += ")";
      return;
    }
    if (piece.type === "char" && piece.raw === ",") {
      current += ",";
      if (!inline()) startLine(1);
      return;
    }
    if (piece.type === "char" && piece.raw === ";") {
      current += ";";
      flush();
      lines.push("");
      brackets.length = 0;
      return;
    }
    if (piece.type === "word" && !inline()) {
      const word = piece.upper;
      const continues = keepWithPrevious;
      keepWithPrevious = false;
      if (word === "BETWEEN") betweenOpen = true;
      const nextWord = next?.type === "word" ? next.upper : "";
      if (!continues) {
        const joinStart = JOIN_PREFIX.has(word) && (nextWord === "JOIN" || nextWord === "OUTER");
        const byStart = (word === "GROUP" || word === "ORDER") && nextWord === "BY";
        if (CLAUSE.has(word) || joinStart || byStart) {
          const firstInBracket = previous?.type === "char" && previous.raw === "(";
          if (current.trim() || firstInBracket) startLine();
          current += text;
          if (joinStart || byStart || word === "DELETE" || word === "INSERT") keepWithPrevious = true;
          return;
        }
        if (word === "AND" && betweenOpen) betweenOpen = false;
        else if (word === "AND" || word === "OR") { startLine(1); current += text; return; }
      } else if (word === "OUTER") keepWithPrevious = true;
    }
    add(text);
  });
  flush();
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}

export function run(input: string, options: SqlFormatOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => formatSql(text, { dialect: options?.dialect === "mysql" ? "mysql" : "standard", uppercase: options?.uppercase ?? true }), ctx, { working: "Formatting SQL", done: "SQL formatted", failed: "Formatting" });
}
