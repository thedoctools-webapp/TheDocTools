import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface RobotsOptions { path: string; agent: string }
export const DEFAULT_ROBOTS_OPTIONS: RobotsOptions = { path: "", agent: "" };

export interface RobotsRule { allow: boolean; pattern: string; line: number }
export interface RobotsGroup { agents: string[]; rules: RobotsRule[] }
export interface RobotsFile { groups: RobotsGroup[]; sitemaps: string[]; notUnderstood: { line: number; text: string }[] }

/** Directives some crawlers read that do not allow or block a path; they are accepted and ignored. */
const OTHER_DIRECTIVES = new Set(["crawl-delay", "host", "clean-param", "request-rate", "visit-time"]);

/** Reads robots.txt the way RFC 9309 describes: consecutive User-agent lines share the rules that follow them. */
export function parseRobots(text: string): RobotsFile {
  const file: RobotsFile = { groups: [], sitemaps: [], notUnderstood: [] };
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;
  text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/).forEach((raw, index) => {
    const hash = raw.indexOf("#");
    const line = (hash < 0 ? raw : raw.slice(0, hash)).trim();
    if (line === "") return;
    const colon = line.indexOf(":");
    const key = colon < 0 ? "" : line.slice(0, colon).trim().toLowerCase();
    const value = colon < 0 ? "" : line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) { current = { agents: [], rules: [] }; file.groups.push(current); }
      current.agents.push(value);
      lastWasAgent = true;
      return;
    }
    if (key === "sitemap") { file.sitemaps.push(value); return; }
    if (OTHER_DIRECTIVES.has(key)) return;
    if (key === "allow" || key === "disallow") {
      if (!current) { file.notUnderstood.push({ line: index + 1, text: `${line} (no User-agent line comes before this rule)` }); return; }
      lastWasAgent = false;
      // An empty Disallow blocks nothing and an empty Allow allows nothing new, so neither is a rule.
      if (value !== "") current.rules.push({ allow: key === "allow", pattern: value, line: index + 1 });
      return;
    }
    file.notUnderstood.push({ line: index + 1, text: line });
  });
  return file;
}

/** Makes the two ways of writing the same address compare equal: non-ASCII characters are percent-encoded and hex digits are upper case. */
export function normalisePath(path: string): string {
  let out = "";
  for (const char of path) {
    if (char.codePointAt(0)! > 0x7f) { try { out += encodeURIComponent(char); } catch { out += char; } }
    else out += char;
  }
  return out.replace(/%[0-9a-fA-F]{2}/g, (escape) => escape.toUpperCase());
}

/** True when a robots.txt pattern matches the start of the path; * stands for any characters and a final $ marks the end. */
export function patternMatches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  if (parts.length === 1) return !anchored || at === path.length;
  for (let i = 1; i < parts.length; i += 1) {
    const part = parts[i];
    const last = i === parts.length - 1;
    if (last && anchored) {
      // The final piece must sit at the very end, after everything matched so far.
      return path.length - part.length >= at && path.endsWith(part);
    }
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return true;
}

export interface RobotsVerdict { allowed: boolean; path: string; agent: string; groupNote: string; deciding: RobotsRule | null; others: RobotsRule[] }

function pathToTest(typed: string): string {
  const value = typed.trim();
  if (value === "") throw new InvalidTextInput("Type the path to test, for example /admin/settings.");
  if (/^https?:\/\//i.test(value)) {
    try { const url = new URL(value); return url.pathname + url.search; } catch { throw new InvalidTextInput("That web address could not be read."); }
  }
  if (!value.startsWith("/")) throw new InvalidTextInput("A path starts with a slash, for example /admin/settings. A full address starting with https:// also works.");
  return value;
}

export function testRobots(text: string, options: RobotsOptions): RobotsVerdict & { file: RobotsFile } {
  if (text.trim() === "") throw new InvalidTextInput("Paste the robots.txt file first.");
  const path = pathToTest(options.path);
  const agent = options.agent.trim() || "*";
  if (/\s/.test(agent)) throw new InvalidTextInput("Type the crawler's short name only, for example Googlebot.");
  const file = parseRobots(text);
  const named = (name: string) => file.groups.filter((group) => group.agents.some((value) => value.toLowerCase() === name.toLowerCase()));
  let groups = agent === "*" ? [] : named(agent);
  let groupNote: string;
  if (groups.length) groupNote = `User-agent: ${agent}`;
  else {
    groups = named("*");
    if (groups.length) groupNote = agent === "*" ? "User-agent: *" : `User-agent: * (no group names ${agent})`;
    else groupNote = agent === "*" ? "none (the file has no * group, so nothing is blocked)" : `none (no group names ${agent} and there is no * group, so nothing is blocked)`;
  }
  const target = normalisePath(path);
  const matching = groups.flatMap((group) => group.rules).filter((rule) => patternMatches(normalisePath(rule.pattern), target));
  // The longest rule wins; when an Allow and a Disallow are equally long, Allow wins.
  matching.sort((a, b) => normalisePath(b.pattern).length - normalisePath(a.pattern).length || Number(b.allow) - Number(a.allow) || a.line - b.line);
  const deciding = matching[0] ?? null;
  return { allowed: deciding ? deciding.allow : true, path, agent, groupNote, deciding, others: matching.slice(1), file };
}

const ruleText = (rule: RobotsRule) => `${rule.allow ? "Allow" : "Disallow"}: ${rule.pattern} (line ${rule.line})`;

export function robotsReport(text: string, options: RobotsOptions): string {
  const result = testRobots(text, options);
  const who = result.agent === "*" ? "any crawler" : result.agent;
  const lines = [
    `${result.allowed ? "ALLOWED" : "BLOCKED"}: ${result.path} for ${who}`,
    `Deciding rule: ${result.deciding ? ruleText(result.deciding) : "none matched, so crawling is allowed"}`,
    `Group used: ${result.groupNote}`,
  ];
  if (result.others.length) lines.push("", `Other matching rules (${result.others.length}):`, ...result.others.map(ruleText));
  if (result.file.sitemaps.length) lines.push("", `Sitemaps (${result.file.sitemaps.length}):`, ...result.file.sitemaps);
  if (result.file.notUnderstood.length) lines.push("", `Lines not understood (${result.file.notUnderstood.length}):`, ...result.file.notUnderstood.map((item) => `Line ${item.line}: ${item.text}`));
  lines.push("", "The longest matching rule wins and Allow wins a tie. robots.txt controls crawling only; a blocked address can still be listed in search results.");
  return lines.join("\n");
}

export function run(input: string, options: RobotsOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => robotsReport(text, { ...DEFAULT_ROBOTS_OPTIONS, ...options }), ctx, { working: "Testing rules", done: "Test finished", failed: "Testing the rules" });
}
