import { InvalidTextInput } from "./textTransform";

export interface XmlElement {
  type: "element";
  name: string;
  open: string;
  close: string;
  selfClosing: boolean;
  children: XmlNode[];
  /** Offsets of the whole element in the source, so content can be copied exactly. */
  start: number;
  end: number;
}
export interface XmlLeaf { type: "text" | "cdata" | "comment" | "other"; raw: string }
export type XmlNode = XmlElement | XmlLeaf;

// Order matters: CDATA, comments, processing instructions and DOCTYPE are matched before plain tags so
// their contents are never read as markup. Tags may hold ">" inside quoted attribute values.
const TOKEN = /<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^<>[\]"']|"[^"]*"|'[^']*'|\[[\s\S]*?\])*>|<(?:[^<>"']|"[^"]*"|'[^']*')+>/gi;

function tagName(tag: string): string {
  return /^<\/?\s*([^\s/>]+)/.exec(tag)?.[1] ?? "";
}

/** Builds a light tree of an XML document. Well-formedness is checked only as far as tag nesting. */
export function parseXml(input: string): XmlNode[] {
  if (!input.trim()) throw new InvalidTextInput("Enter some XML first.");
  const root: XmlNode[] = [];
  const stack: XmlElement[] = [];
  const siblings = () => (stack.length ? stack[stack.length - 1].children : root);
  const pushText = (text: string) => {
    if (!text) return;
    if (text.includes("<")) throw new InvalidTextInput(`There is an unfinished tag near "${text.slice(text.indexOf("<"), text.indexOf("<") + 30).trim()}".`);
    siblings().push({ type: "text", raw: text });
  };
  let last = 0;
  let tags = 0;
  for (const match of input.matchAll(TOKEN)) {
    const token = match[0];
    pushText(input.slice(last, match.index));
    last = match.index + token.length;
    tags += 1;
    if (token.startsWith("<![CDATA[")) siblings().push({ type: "cdata", raw: token });
    else if (token.startsWith("<!--")) siblings().push({ type: "comment", raw: token });
    else if (token.startsWith("<?") || token.startsWith("<!")) siblings().push({ type: "other", raw: token });
    else if (token.startsWith("</")) {
      const name = tagName(token);
      const open = stack.pop();
      if (!open) throw new InvalidTextInput(`The closing tag </${name}> has no matching opening tag.`);
      if (open.name !== name) throw new InvalidTextInput(`<${open.name}> is closed by </${name}>. Tags must close in the order they opened.`);
      open.close = token;
      open.end = last;
    } else {
      const name = tagName(token);
      if (!name) throw new InvalidTextInput(`"${token.slice(0, 30)}" is not a valid tag.`);
      const selfClosing = /\/\s*>$/.test(token);
      const element: XmlElement = { type: "element", name, open: token, close: "", selfClosing, children: [], start: match.index, end: last };
      siblings().push(element);
      if (!selfClosing) stack.push(element);
    }
  }
  if (tags === 0) throw new InvalidTextInput("No XML tags were found in this text.");
  pushText(input.slice(last));
  if (stack.length) throw new InvalidTextInput(`<${stack[stack.length - 1].name}> is never closed.`);
  return root;
}

const NAMED: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

/** Decodes the five predefined entities and numeric references; anything else is left as written. */
export function decodeXmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (whole, body: string) => {
    if (body[0] !== "#") return NAMED[body];
    const code = body[1] === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : whole;
  });
}

/** Attribute name/value pairs of an opening tag, in source order, with entities decoded. */
export function xmlAttributes(openTag: string): Array<[string, string]> {
  const body = openTag.replace(/^<\s*[^\s/>]+/, "");
  const pairs: Array<[string, string]> = [];
  for (const match of body.matchAll(/([^\s=/<>"']+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    pairs.push([match[1], decodeXmlEntities(match[2] ?? match[3] ?? "")]);
  }
  return pairs;
}
