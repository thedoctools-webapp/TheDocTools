// Draws cleaned document HTML (from lib/safeHtml.sanitizeDocumentHtml) onto a canvas as one picture,
// as tall as the document needs, so nothing below the first screen is dropped.
import { wrapText } from "./wrapText";

const MAX_CANVAS = 16000; // browsers refuse taller canvases
const STYLE = "font-family:Arial,sans-serif;line-height:1.6;padding:40px;color:#000;background:#fff;box-sizing:border-box;";

export class DocumentTooLong extends Error {}

/** HTML as well-formed XHTML, so "&", "<br>" and "<img>" survive inside an SVG. */
function toXhtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const s = new XMLSerializer();
  return Array.from(doc.body.childNodes, (n) => s.serializeToString(n)).join("");
}

const CONTENT_STYLE = "img{max-width:100%;height:auto}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px;vertical-align:top}";

/**
 * Lays the HTML out in an empty frame of its own and returns its height and text. The app's own style sheet
 * removes heading and paragraph spacing, so measuring inside the app page gave a height far smaller than the
 * drawn document needs and the picture was cut off. The frame runs no scripts.
 */
async function measure(html: string, width: number): Promise<{ height: number; plain: string }> {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.tabIndex = -1;
  frame.style.cssText = `position:fixed;left:-99999px;top:0;width:${width}px;height:10px;border:0;visibility:hidden;`;
  const loaded = new Promise<void>((resolve) => { frame.onload = () => resolve(); });
  frame.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${CONTENT_STYLE}</style></head><body style="margin:0"><div id="doc" style="${STYLE}width:${width}px">${html}</div></body></html>`;
  document.body.appendChild(frame);
  try {
    await loaded;
    const box = frame.contentDocument?.getElementById("doc");
    if (!box) throw new Error("The document could not be measured in this browser.");
    await Promise.all(Array.from(box.querySelectorAll("img"), (img) => img.decode().catch(() => undefined)));
    return { height: Math.max(Math.ceil(box.getBoundingClientRect().height), 200), plain: box.innerText || box.textContent || "" };
  } finally { frame.remove(); }
}

export async function renderDocumentToCanvas(html: string, width = 800): Promise<HTMLCanvasElement> {
  const { height, plain } = await measure(html, width);
  if (height > MAX_CANVAS) throw new DocumentTooLong("This document is too long to fit in one picture. Split it into parts with Word Splitter first.");
  const scale = height * 2 <= MAX_CANVAS ? 2 : 1;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale; canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser could not make a picture this large.");
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, width, height);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="${STYLE}width:${width}px"><style>${CONTENT_STYLE}</style>${toXhtml(html)}</div></foreignObject></svg>`;
  const drawn = await new Promise<boolean>((resolve) => {
    const img = new window.Image();
    img.onload = () => { ctx.drawImage(img, 0, 0, width, height); resolve(true); };
    img.onerror = () => resolve(false);
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
  if (drawn) return canvas;
  // Browsers that cannot draw HTML into a picture get the text alone, wrapped, on a canvas of its own height.
  ctx.font = "16px Arial";
  const lines = wrapText(plain, width - 80, (s) => ctx.measureText(s).width);
  const textHeight = lines.length * 24 + 100;
  if (textHeight > MAX_CANVAS) throw new DocumentTooLong("This document is too long to fit in one picture. Split it into parts with Word Splitter first.");
  const fallback = document.createElement("canvas");
  fallback.width = width; fallback.height = textHeight;
  const fctx = fallback.getContext("2d");
  if (!fctx) throw new Error("This browser could not make a picture this large.");
  fctx.fillStyle = "#ffffff"; fctx.fillRect(0, 0, width, textHeight);
  fctx.font = "16px Arial"; fctx.fillStyle = "#000";
  lines.forEach((line, i) => fctx.fillText(line, 40, 60 + i * 24));
  return fallback;
}
