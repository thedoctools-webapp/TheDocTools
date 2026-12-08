import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { parseXml, type XmlElement, type XmlNode } from "../shared/xmlText";

export interface XmlFormatOptions { indent: "2" | "4" | "tab" }

const UNIT = { "2": "  ", "4": "    ", tab: "\t" } as const;

/** Text or CDATA inside an element means its spacing may matter, so that element is copied exactly. */
function keepsExactContent(element: XmlElement): boolean {
  if (/\sxml:space\s*=\s*["']preserve["']/.test(element.open)) return true;
  if (element.children.length === 0) return true;
  if (element.children.every((child) => child.type === "text")) return true;
  return element.children.some((child) => child.type === "cdata" || (child.type === "text" && child.raw.trim() !== ""));
}

/** Indents elements that only hold other elements. Text, CDATA, comments and attribute values are never changed. */
export function formatXml(input: string, options: XmlFormatOptions): string {
  const unit = UNIT[options.indent] ?? UNIT["2"];
  const lines: string[] = [];
  const walk = (nodes: XmlNode[], depth: number) => {
    const pad = unit.repeat(depth);
    for (const node of nodes) {
      if (node.type === "text") {
        if (node.raw.trim()) lines.push(pad + node.raw.trim());
      } else if (node.type !== "element") {
        lines.push(pad + node.raw);
      } else if (node.selfClosing) {
        lines.push(pad + node.open);
      } else if (keepsExactContent(node)) {
        lines.push(pad + input.slice(node.start, node.end));
      } else {
        lines.push(pad + node.open);
        walk(node.children, depth + 1);
        lines.push(pad + node.close);
      }
    }
  };
  walk(parseXml(input), 0);
  return lines.join("\n");
}

export function run(input: string, options: XmlFormatOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => formatXml(text, { indent: options?.indent ?? "2" }), ctx, { working: "Formatting XML", done: "XML formatted", failed: "Formatting" });
}
