import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { decodeXmlEntities, parseXml, xmlAttributes, type XmlElement } from "../shared/xmlText";

type Json = string | Json[] | { [key: string]: Json };

// Null-prototype objects so a tag or attribute called "__proto__" is stored as data.
const bag = (): { [key: string]: Json } => Object.create(null);

function elementToJson(element: XmlElement): Json {
  const attributes = xmlAttributes(element.open);
  const texts: string[] = [];
  const children = bag();
  let hasChildren = false;
  let run: Array<{ cdata: boolean; value: string }> = [];
  const flush = () => {
    if (!run.length) return;
    const hasCdata = run.some((piece) => piece.cdata);
    // CDATA is kept exactly. Plain text is trimmed only at the outer edges of the run, never where it meets CDATA.
    const lastIndex = run.length - 1;
    const value = run.map((piece, index) => {
      if (piece.cdata) return piece.value;
      let text = piece.value;
      if (index === 0) text = text.trimStart();
      if (index === lastIndex) text = text.trimEnd();
      return text;
    }).join("");
    if (value !== "" || hasCdata) texts.push(value);
    run = [];
  };
  for (const child of element.children) {
    if (child.type === "text") run.push({ cdata: false, value: decodeXmlEntities(child.raw) });
    else if (child.type === "cdata") run.push({ cdata: true, value: child.raw.slice(9, -3) });
    else if (child.type === "element") {
      flush();
      hasChildren = true;
      const value = elementToJson(child);
      if (child.name in children) {
        const existing = children[child.name];
        if (Array.isArray(existing)) existing.push(value);
        else children[child.name] = [existing, value];
      } else children[child.name] = value;
    }
  }
  flush();
  if (!attributes.length && !hasChildren) return texts[0] ?? "";
  const result = bag();
  if (attributes.length) {
    const map = bag();
    for (const [name, value] of attributes) map[name] = value;
    result["@attributes"] = map;
  }
  for (const key of Object.keys(children)) result[key] = children[key];
  if (texts.length) result["#text"] = texts.length === 1 ? texts[0] : texts;
  return result;
}

/** Converts one XML document to JSON: attributes under "@attributes", repeated tags as arrays, mixed text under "#text". */
export function xmlToJson(input: string): string {
  const nodes = parseXml(input);
  const roots = nodes.filter((node): node is XmlElement => node.type === "element");
  if (roots.length !== 1) throw new InvalidTextInput(roots.length === 0 ? "No XML element was found in this text." : "XML needs a single outer element. Wrap these elements in one parent tag.");
  if (nodes.some((node) => (node.type === "text" && node.raw.trim()) || node.type === "cdata")) throw new InvalidTextInput("There is text outside the outer element. Move it inside a tag or remove it.");
  const result = bag();
  result[roots[0].name] = elementToJson(roots[0]);
  return JSON.stringify(result, null, 2);
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, xmlToJson, ctx, { working: "Converting XML", done: "XML converted", failed: "Converting" });
}
