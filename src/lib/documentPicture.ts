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

export async function renderDocumentToCanvas(html: string, width = 800): Promise<HTMLCanvasElement> {
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = `${STYLE}position:fixed;left:-99999px;top:0;width:${width}px;`;
  probe.innerHTML = `<style>img{max-width:100%}</style>${html}`;
  document.body.appendChild(probe);
  await Promise.all(Array.from(probe.querySelectorAll("img"), (img) => img.decode().catch(() => undefined)));
  const height = Math.max(Math.ceil(probe.scrollHeight), 200);
  const plain = probe.innerText || probe.textContent || "";
  probe.remove();
  if (height > MAX_CANVAS) throw new DocumentTooLong("This document is too long to fit in one picture. Split it into parts with Word Splitter first.");
  const scale = height * 2 <= MAX_CANVAS ? 2 : 1;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale; canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser could not make a picture this large.");
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, width, height);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="${STYLE}width:${width}px"><style>img{max-width:100%}</style>${toXhtml(html)}</div></foreignObject></svg>`;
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
