import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { decodeXmlEntities, parseXml, xmlAttributes, type XmlElement, type XmlNode } from "../shared/xmlText";
import { csvCell } from "../shared/csv";

export interface XmlToCsvOptions { rowTag: string }
export const DEFAULT_XML_TO_CSV_OPTIONS: XmlToCsvOptions = { rowTag: "" };

const elementsOf = (nodes: XmlNode[]): XmlElement[] => nodes.filter((node): node is XmlElement => node.type === "element");

function ownText(element: XmlElement): string {
  return element.children.map((child) => child.type === "text" ? decodeXmlEntities(child.raw) : child.type === "cdata" ? child.raw.slice(9, -3) : "").join("");
}

/** Writes one element into a row: attributes as [@name] (a cell starting with @ would be read as a formula by spreadsheets), child elements by name, nested ones joined with dots, repeats numbered. */
function fill(element: XmlElement, prefix: string, row: Map<string, string>): void {
  for (const [name, value] of xmlAttributes(element.open)) row.set(`${prefix.replace(/\.$/, "")}[@${name}]`, value);
  const seen = new Map<string, number>();
  for (const child of elementsOf(element.children)) {
    const nth = (seen.get(child.name) ?? 0) + 1;
    seen.set(child.name, nth);
    const key = `${prefix}${child.name}${nth > 1 ? `[${nth}]` : ""}`;
    const nested = elementsOf(child.children).length > 0;
    const text = ownText(child);
    if (!nested) row.set(key, text);
    else if (text.trim() !== "") row.set(key, text.trim());
    if (nested || xmlAttributes(child.open).length > 0) fill(child, `${key}.`, row);
  }
}

function findRows(nodes: XmlNode[], tag: string, out: XmlElement[]): void {
  for (const element of elementsOf(nodes)) {
    if (element.name === tag) out.push(element); else findRows(element.children, tag, out);
  }
}

export function xmlToRows(xml: string, options: XmlToCsvOptions): { headers: string[]; rows: string[][] } {
  const tree = parseXml(xml);
  const root = elementsOf(tree)[0];
  if (!root) throw new InvalidTextInput("No XML element was found in this text.");
  const tag = options.rowTag.trim().replace(/^<|\/?>$/g, "");
  let rowElements: XmlElement[] = [];
  if (tag) {
    findRows(tree, tag, rowElements);
    if (!rowElements.length) throw new InvalidTextInput(`No <${tag}> elements were found. Tag names must match exactly, including capital letters.`);
  } else {
    rowElements = elementsOf(root.children);
    if (!rowElements.length) throw new InvalidTextInput(`<${root.name}> has no elements inside it to use as rows.`);
  }
  const headers: string[] = [];
  const known = new Set<string>();
  const records = rowElements.map((element) => {
    const row = new Map<string, string>();
    fill(element, "", row);
    // A row that is only text, such as <item>apple</item>, keeps its text in a column named after the tag.
    if (elementsOf(element.children).length === 0) { const text = ownText(element); if (text.trim() !== "" || row.size === 0) row.set(element.name, text); }
    else if (ownText(element).trim() !== "") row.set("#text", ownText(element).trim());
    for (const key of row.keys()) if (!known.has(key)) { known.add(key); headers.push(key); }
    return row;
  });
  return { headers, rows: records.map((row) => headers.map((header) => row.get(header) ?? "")) };
}

export function xmlToCsv(xml: string, options: XmlToCsvOptions): string {
  const { headers, rows } = xmlToRows(xml, options);
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

export function run(input: string, options: XmlToCsvOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => xmlToCsv(text, { ...DEFAULT_XML_TO_CSV_OPTIONS, ...options }), ctx, { working: "Converting XML", done: "CSV ready", failed: "Converting the XML" });
}
