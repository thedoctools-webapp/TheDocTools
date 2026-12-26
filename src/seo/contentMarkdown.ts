import { escapeHtml } from "./prerender";

export type InlineToken = { text: string; bold?: boolean; href?: string };
export type MarkdownBlock = { type: "paragraph" | "h2" | "h3"; lines: string[] } |
  { type: "ul" | "ol"; lines: string[] } | { type: "table"; rows: string[][] };

/** No raw HTML, protocol-relative links, executable schemes or control characters. */
export function safeEditorialLink(href: string): boolean {
  return !/[\u0000-\u0020\\]/.test(href) &&
    (/^\/(?!\/)/.test(href) || /^#[^\s]*$/.test(href) || /^https?:\/\//i.test(href));
}
export function markdownInline(text: string): InlineToken[] {
  const out: InlineToken[] = [];
  const rx = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const m of text.matchAll(rx)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    if (m[1]) out.push({ text: m[1], bold: true });
    else out.push({ text: m[2], ...(safeEditorialLink(m[3]) ? { href: m[3] } : {}) });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
export function markdownBlocks(source: string): MarkdownBlock[] {
  if (!source.trim()) return [];
  return source.trim().split(/\n{2,}/).map((b): MarkdownBlock => {
    const lines = b.split("\n");
    if (b.startsWith("## ")) return { type: "h2", lines: [b.slice(3)] };
    if (b.startsWith("### ")) return { type: "h3", lines: [b.slice(4)] };
    if (lines.every((l) => /^- /.test(l))) return { type: "ul", lines: lines.map((l) => l.slice(2)) };
    if (lines.every((l) => /^\d+\. /.test(l))) return { type: "ol", lines: lines.map((l) => l.replace(/^\d+\. /, "")) };
    if (lines.length >= 2 && lines.every((l) => l.startsWith("|"))) return {
      type: "table", rows: [lines[0], ...lines.slice(2)].map((l) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim())),
    };
    return { type: "paragraph", lines };
  });
}
const inlineHtml = (s: string) => markdownInline(s).map((t) => {
  const text = escapeHtml(t.text);
  return t.bold ? `<strong>${text}</strong>` : t.href ? `<a href="${escapeHtml(t.href)}">${text}</a>` : text;
}).join("");
export function renderEditorialMarkdown(source: string): string {
  return markdownBlocks(source).map((b) => {
    if (b.type === "table") return `<table><thead><tr>${b.rows[0].map((c) => `<th>${inlineHtml(c)}</th>`).join("")}</tr></thead><tbody>${b.rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${inlineHtml(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    if (b.type === "ul" || b.type === "ol") return `<${b.type}>${b.lines.map((l) => `<li>${inlineHtml(l)}</li>`).join("")}</${b.type}>`;
    const tag = b.type === "paragraph" ? "p" : b.type;
    return `<${tag}>${inlineHtml(b.lines.join(" "))}</${tag}>`;
  }).join("\n");
}