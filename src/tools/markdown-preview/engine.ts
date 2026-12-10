import DOMPurify from "dompurify";
import type { EngineContext, EngineResult } from "../types";
import { encodeHtmlEntities } from "../shared/htmlEntityCodec";
import { markdownToHtml } from "../shared/markdownText";
import { runTextTransform } from "../shared/textTransform";

export interface MarkdownPreviewOptions { lineBreaks: boolean }
export const DEFAULT_OPTIONS: MarkdownPreviewOptions = { lineBreaks: false };

/** Tags that could restyle the page around the preview, send data or load something from another site. */
const NOT_IN_PREVIEW = ["style", "form", "input", "button", "textarea", "select", "option", "video", "audio", "source", "picture", "track", "map", "area", "dialog"];

export interface PreviewPart { html: string; picturesHeldBack: number; title: string }

/**
 * Markdown as HTML that is safe to place inside this app: scripts and event handlers removed, no styles, classes or ids
 * (they could cover the page), links open in a new tab, and pictures from other sites are not requested: their
 * description is shown instead. Pictures written into the text itself (data: addresses) are shown.
 */
export async function previewHtml(markdown: string, options: MarkdownPreviewOptions = DEFAULT_OPTIONS): Promise<PreviewPart> {
  const raw = await markdownToHtml(markdown, { rawHtml: "keep", lineBreaks: options.lineBreaks });
  const clean = DOMPurify.sanitize(raw, { USE_PROFILES: { html: true }, FORBID_TAGS: NOT_IN_PREVIEW, FORBID_ATTR: ["style", "class", "id", "srcset", "name", "background", "poster"] });
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${clean}`, "text/html");
  let picturesHeldBack = 0;
  doc.body.querySelectorAll("img").forEach((img) => {
    if (/^data:image\/(?:png|jpeg|gif|webp);/i.test(img.getAttribute("src") ?? "")) return;
    picturesHeldBack += 1;
    const stand = doc.createElement("span");
    stand.setAttribute("data-held-picture", "");
    stand.textContent = `[picture: ${img.getAttribute("alt")?.trim() || "no description"}]`;
    img.replaceWith(stand);
  });
  doc.body.querySelectorAll("a[href]").forEach((a) => { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener noreferrer"); });
  const title = doc.body.querySelector("h1, h2, h3, h4, h5, h6")?.textContent?.trim() ?? "";
  return { html: doc.body.innerHTML, picturesHeldBack, title };
}

const PAGE_STYLE = "body{max-width:46rem;margin:2rem auto;padding:0 1rem;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.6;color:#1a202c;background:#fff}pre{background:#f1f5f9;padding:.75rem;overflow:auto;border-radius:.375rem}code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9em}blockquote{border-left:.25rem solid #a0aec0;margin-left:0;padding-left:1rem;color:#4a5568}table{border-collapse:collapse}th,td{border:1px solid #a0aec0;padding:.25rem .5rem}img{max-width:100%}hr{border:0;border-top:1px solid #a0aec0}";

/** A complete web page of the Markdown: scripts and event handlers are removed; pictures and links stay as written. */
export async function markdownPage(markdown: string, options: MarkdownPreviewOptions = DEFAULT_OPTIONS): Promise<string> {
  const raw = await markdownToHtml(markdown, { rawHtml: "keep", lineBreaks: options.lineBreaks });
  const body = DOMPurify.sanitize(raw, { USE_PROFILES: { html: true }, FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select"] });
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${body}`, "text/html");
  const title = doc.body.querySelector("h1, h2, h3, h4, h5, h6")?.textContent?.trim() || "Document";
  return `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${encodeHtmlEntities(title)}</title>\n<style>${PAGE_STYLE}</style>\n</head>\n<body>\n${body}</body>\n</html>\n`;
}

export function run(input: string, options: MarkdownPreviewOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => markdownPage(text, { ...DEFAULT_OPTIONS, ...options }), ctx, { working: "Reading Markdown", done: "Page ready", failed: "Markdown preview" });
}
