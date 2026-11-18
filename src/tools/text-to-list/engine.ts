import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type ListStyle = "numbered" | "bulleted" | "html";

function escapeHtmlText(value: string): string {
  return value.replace(/[&<>"']/gu, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

export function convertTextToList(input: string, style: ListStyle): string {
  const lines = input.split("\n").filter(Boolean);
  if (style === "numbered") return lines.map((line, index) => `${index + 1}. ${line}`).join("\n");
  if (style === "bulleted") return lines.map((line) => `- ${line}`).join("\n");
  return `<ul>\n${lines.map((line) => `  <li>${escapeHtmlText(line)}</li>`).join("\n")}\n</ul>`;
}

export async function run(input: string, options: { style: ListStyle }, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const output = convertTextToList(input, options.style);
    ctx.onProgress(100, "List ready");
    return { ok: true, data: output, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: input.split("\n").length, itemsOut: input.split("\n").filter(Boolean).length } };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "List conversion was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not convert this text to a list." } };
  }
}