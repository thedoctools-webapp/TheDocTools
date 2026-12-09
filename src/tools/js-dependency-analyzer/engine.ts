import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { parseJsAst, type JsNode } from "../shared/jsCode";

export type ImportKind = "import" | "export" | "require" | "dynamic";
export interface FoundImport { path: string; kind: ImportKind }
export interface ImportFindings { imports: FoundImport[]; computed: number }

/** Modules that ship with Node.js; a bare import of one of these names loads the built-in. */
const NODE_BUILT_INS = new Set(["assert", "async_hooks", "buffer", "child_process", "cluster", "console", "constants", "crypto", "dgram", "diagnostics_channel", "dns", "domain", "events", "fs", "http", "http2", "https", "inspector", "module", "net", "os", "path", "perf_hooks", "process", "punycode", "querystring", "readline", "repl", "stream", "string_decoder", "timers", "tls", "tty", "url", "util", "v8", "vm", "worker_threads", "zlib"]);

/** A fixed path from a string or a template with no ${...} parts; anything else is worked out while the program runs. */
function fixedPath(node: unknown): string | null {
  const n = node as JsNode | null;
  if (!n) return null;
  if (n.type === "Literal" && typeof n.value === "string") return n.value;
  if (n.type === "TemplateLiteral" && Array.isArray(n.expressions) && n.expressions.length === 0) {
    const quasi = (n.quasis as Array<{ value: { cooked: string | null } }>)[0];
    return quasi?.value.cooked ?? null;
  }
  return null;
}

export async function findImports(code: string): Promise<ImportFindings> {
  const ast = await parseJsAst(code);
  const found: ImportFindings = { imports: [], computed: 0 };
  const add = (source: unknown, kind: ImportKind) => {
    const path = fixedPath(source);
    if (path === null) found.computed += 1; else found.imports.push({ path, kind });
  };
  const visit = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    const n = node as JsNode;
    if (typeof n.type === "string") {
      if (n.type === "ImportDeclaration") add(n.source, "import");
      else if ((n.type === "ExportNamedDeclaration" || n.type === "ExportAllDeclaration") && n.source) add(n.source, "export");
      else if (n.type === "ImportExpression") add(n.source, "dynamic");
      else if (n.type === "CallExpression") {
        const callee = n.callee as JsNode | undefined;
        const args = n.arguments as unknown[];
        if (callee?.type === "Identifier" && callee.name === "require" && args.length === 1) add(args[0], "require");
      }
    }
    for (const key of Object.keys(n)) if (key !== "type") visit(n[key]);
  };
  visit(ast);
  return found;
}

export type ImportGroup = "package" | "node" | "local" | "web";

export function classifyImport(path: string): { group: ImportGroup; name: string } {
  if (/^\.{1,2}(?:\/|$)/.test(path) || path.startsWith("/")) return { group: "local", name: path };
  if (/^(?:https?|data|blob|file):/i.test(path)) return { group: "web", name: path };
  if (path.startsWith("node:")) return { group: "node", name: path };
  const parts = path.split("/");
  const name = path.startsWith("@") && parts.length > 1 ? `${parts[0]}/${parts[1]}` : parts[0];
  if (NODE_BUILT_INS.has(name)) return { group: "node", name: path };
  return { group: "package", name };
}

export async function dependencyReport(code: string): Promise<string> {
  const found = await findImports(code);
  if (found.imports.length === 0 && found.computed === 0) return "No import, export from or require() statements were found.";
  const count = (kind: ImportKind) => found.imports.filter((item) => item.kind === kind).length;
  const groups: Record<ImportGroup, Map<string, { count: number; paths: Set<string> }>> = { package: new Map(), node: new Map(), local: new Map(), web: new Map() };
  for (const item of found.imports) {
    const { group, name } = classifyImport(item.path);
    const entry = groups[group].get(name) ?? { count: 0, paths: new Set<string>() };
    entry.count += 1;
    if (item.path !== name) entry.paths.add(item.path);
    groups[group].set(name, entry);
  }
  const lines = [
    `Statements found: ${found.imports.length + found.computed}`,
    `import: ${count("import")} | export from: ${count("export")} | require(): ${count("require")} | import(): ${count("dynamic")}${found.computed ? ` | computed path: ${found.computed}` : ""}`,
  ];
  const section = (title: string, group: ImportGroup) => {
    const entries = [...groups[group]].sort((x, y) => x[0].localeCompare(y[0]));
    if (!entries.length) return;
    lines.push("", `${title} (${entries.length}):`, ...entries.map(([name, entry]) => `${name}: ${entry.count} ${entry.count === 1 ? "time" : "times"}${entry.paths.size ? ` (${[...entry.paths].join(", ")})` : ""}`));
  };
  section("Packages", "package");
  section("Node.js built-ins", "node");
  section("Local files", "local");
  section("Web addresses", "web");
  if (found.computed) lines.push("", `${found.computed} ${found.computed === 1 ? "path is" : "paths are"} worked out while the program runs, so ${found.computed === 1 ? "it" : "they"} cannot be listed.`);
  return lines.join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, dependencyReport, ctx, { working: "Reading imports", done: "Imports listed", failed: "Reading the imports" });
}
