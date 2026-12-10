// The one Markdown reader and writer for every tool: marked (CommonMark with GitHub tables, task lists and
// strike-through) for Markdown to HTML, Turndown for HTML to Markdown. Both are loaded only when a tool runs.
import { InvalidTextInput } from "./textTransform";

export type RawHtmlMode = "keep" | "escape";
export interface MarkdownToHtmlOptions {
  /** keep: HTML written inside the Markdown is passed through, as Markdown defines. escape: it is shown as text, and links that are not web, mail, phone or same-site links stay as typed. */
  rawHtml: RawHtmlMode;
  /** A single line break becomes <br> (chat and GitHub comment style) instead of a space. */
  lineBreaks: boolean;
}
export const DEFAULT_MARKDOWN_TO_HTML: MarkdownToHtmlOptions = { rawHtml: "keep", lineBreaks: false };

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/**
 * True for a same-site address or a web, mail or phone address. Anything that could be read as another scheme is refused:
 * browsers decode entities (even without the closing semicolon) and drop control characters before reading the scheme.
 */
export function isPlainLinkTarget(href: string): boolean {
  // eslint-disable-next-line no-control-regex
  const bare = href.replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, "");
  if (/^(?:https?|mailto|tel):/i.test(bare)) return true;
  const beforePath = bare.split(/[/?#]/)[0];
  return !beforePath.includes(":") && !beforePath.includes("&");
}

export async function markdownToHtml(markdown: string, options: MarkdownToHtmlOptions = DEFAULT_MARKDOWN_TO_HTML): Promise<string> {
  if (!markdown.trim()) throw new InvalidTextInput("Enter some Markdown first.");
  const { Marked } = await import("marked");
  const reader = new Marked({ gfm: true, breaks: options.lineBreaks });
  if (options.rawHtml === "escape") {
    reader.use({
      renderer: {
        html(token) { return escapeHtml(token.text); },
        link(token) { return isPlainLinkTarget(token.href) ? false : escapeHtml(token.raw); },
        image(token) { return isPlainLinkTarget(token.href) ? false : escapeHtml(token.raw); },
      },
    });
  }
  return reader.parse(markdown, { async: false });
}

export type HeadingStyle = "atx" | "setext";
export type BulletMark = "-" | "*" | "+";
export type LinkStyle = "inlined" | "referenced";
export interface HtmlToMarkdownOptions { headings: HeadingStyle; bullet: BulletMark; links: LinkStyle }
export const DEFAULT_HTML_TO_MARKDOWN: HtmlToMarkdownOptions = { headings: "atx", bullet: "-", links: "inlined" };

/** Parts of a page that hold no readable content; their text must never leak into the result. */
const NOT_CONTENT = ["script", "style", "noscript", "template", "head", "title", "meta", "link", "iframe", "object", "embed", "svg", "canvas"] as const;
/** Inline marks Markdown has no syntax for; they are kept as HTML, which Markdown allows. */
const KEPT_AS_HTML = ["sub", "sup", "kbd", "mark"] as const;

export async function htmlToMarkdown(html: string, options: HtmlToMarkdownOptions = DEFAULT_HTML_TO_MARKDOWN): Promise<string> {
  if (!html.trim()) throw new InvalidTextInput("Enter some HTML first.");
  const [{ default: Turndown }, { gfm }] = await Promise.all([import("turndown"), import("@joplin/turndown-plugin-gfm")]);
  const writer = new Turndown({
    headingStyle: options.headings, bulletListMarker: options.bullet, linkStyle: options.links,
    codeBlockStyle: "fenced", emDelimiter: "*", strongDelimiter: "**", hr: "---",
  });
  writer.use(gfm);
  writer.remove([...NOT_CONTENT] as unknown as (keyof HTMLElementTagNameMap)[]);
  writer.keep([...KEPT_AS_HTML]);
  // One space after the list mark, and wrapped lines lined up under the item's text.
  writer.addRule("listItem", {
    filter: "li",
    replacement(content, node, rules) {
      const parent = node.parentNode as Element | null;
      let mark = `${rules.bulletListMarker} `;
      if (parent && parent.nodeName === "OL") {
        const start = Number(parent.getAttribute("start"));
        const index = Array.prototype.indexOf.call(parent.children, node);
        mark = `${(Number.isInteger(start) && parent.hasAttribute("start") ? start : 1) + index}. `;
      }
      const pad = " ".repeat(mark.length);
      const body = content.replace(/^\n+/, "").replace(/\n+$/, "\n").replace(/\n(?!\n|$)/g, `\n${pad}`);
      return mark + body + (node.nextSibling && !/\n$/.test(body) ? "\n" : "");
    },
  });
  const result = writer.turndown(html).trim();
  if (!result) throw new InvalidTextInput("This HTML holds no readable text. Scripts, styles and embedded pages are left out.");
  return result;
}
