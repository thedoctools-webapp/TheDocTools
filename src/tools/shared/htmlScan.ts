export interface HtmlToken {
  type: "text" | "comment" | "declaration" | "open" | "close" | "raw";
  raw: string;
  /** Lower-case tag name for open, close and raw tokens. */
  name: string;
  selfClosing: boolean;
}

/** Elements whose content is code or pre-formatted text: the whole element is one token and is copied exactly. */
export const RAW_ELEMENTS = new Set(["script", "style", "pre", "textarea"]);
export const VOID_ELEMENTS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
/** Elements that start a new line in the page, so whitespace touching them is not visible. */
export const BLOCK_ELEMENTS = new Set([
  "html", "head", "body", "title", "meta", "link", "base", "style", "script", "noscript", "template", "div", "p", "ul", "ol", "li", "dl", "dt", "dd",
  "table", "thead", "tbody", "tfoot", "tr", "td", "th", "caption", "colgroup", "col", "section", "article", "aside", "header", "footer", "nav", "main",
  "h1", "h2", "h3", "h4", "h5", "h6", "hr", "br", "blockquote", "pre", "form", "fieldset", "legend", "figure", "figcaption", "address", "details",
  "summary", "option", "optgroup", "hgroup", "dialog",
]);

const TAG = /<(\/?)([A-Za-z][^\s/>]*)(?:[^<>"']|"[^"]*"|'[^']*')*>/y;

/** Splits HTML into tags, text, comments and raw elements. It never rejects input: anything unclear stays text. */
export function scanHtml(input: string): HtmlToken[] {
  const tokens: HtmlToken[] = [];
  const n = input.length;
  let text = "";
  const push = (token: HtmlToken) => {
    if (text) { tokens.push({ type: "text", raw: text, name: "", selfClosing: false }); text = ""; }
    tokens.push(token);
  };
  let i = 0;
  while (i < n) {
    if (input[i] !== "<") { text += input[i]; i += 1; continue; }
    if (input.startsWith("<!--", i)) {
      const end = input.indexOf("-->", i + 4);
      const stop = end < 0 ? n : end + 3;
      push({ type: "comment", raw: input.slice(i, stop), name: "", selfClosing: false });
      i = stop;
      continue;
    }
    if (input[i + 1] === "!" || input[i + 1] === "?") {
      const end = input.indexOf(">", i);
      const stop = end < 0 ? n : end + 1;
      push({ type: "declaration", raw: input.slice(i, stop), name: "", selfClosing: false });
      i = stop;
      continue;
    }
    TAG.lastIndex = i;
    const match = TAG.exec(input);
    if (!match) { text += "<"; i += 1; continue; }
    const name = match[2].toLowerCase();
    const closing = match[1] === "/";
    const selfClosing = /\/\s*>$/.test(match[0]);
    let stop = i + match[0].length;
    if (!closing && !selfClosing && RAW_ELEMENTS.has(name)) {
      const closeAt = input.toLowerCase().indexOf(`</${name}`, stop);
      const closeEnd = closeAt < 0 ? -1 : input.indexOf(">", closeAt);
      stop = closeEnd < 0 ? n : closeEnd + 1;
      push({ type: "raw", raw: input.slice(i, stop), name, selfClosing: false });
    } else {
      push({ type: closing ? "close" : "open", raw: match[0], name, selfClosing });
    }
    i = stop;
  }
  if (text) tokens.push({ type: "text", raw: text, name: "", selfClosing: false });
  return tokens;
}

/** The opening tag of a token, stopping at the first ">" outside quotes. */
export function openingTag(raw: string): string {
  let quote = "";
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (quote) { if (ch === quote) quote = ""; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === ">") return raw.slice(0, i + 1);
  }
  return raw;
}

/** Attribute names (lower case) and values of an opening tag. */
export function readAttributes(tag: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const body = tag.replace(/^<[^\s>/]+/, "").replace(/\/?>$/, "");
  for (const match of body.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    const name = match[1].toLowerCase();
    if (!attributes.has(name)) attributes.set(name, match[2] ?? match[3] ?? match[4] ?? "");
  }
  return attributes;
}
