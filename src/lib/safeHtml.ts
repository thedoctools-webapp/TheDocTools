import DOMPurify from "dompurify";

/**
 * Cleans HTML made from a user's document before it is shown on screen or saved: scripts, event handlers
 * and script links are removed, while text, formatting, tables and embedded images stay.
 */
export function sanitizeDocumentHtml(html: string): string {
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
}

/** The text of an HTML string, read in an inert document: no script runs and no image or other file is requested. */
export function htmlToPlainText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, style, template, noscript").forEach((node) => node.remove());
  return doc.body?.textContent ?? "";
}
