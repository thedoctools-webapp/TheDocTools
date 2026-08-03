/**
 * Semantic content architecture | chunking for AI retrieval.
 *
 * Each chunk keeps heading context, entity context, topic, source content id,
 * content version, URL and canonical URL so an answer engine can cite it
 * without re-crawling the page. Chunk kinds map to AI-search content blocks:
 * definition, answer, steps, faq, comparison, specs, use_case, limitation.
 */
import { absolute, normalizePath } from "./canonical";
import type { ContentType } from "./types";

export type ChunkKind =
  | "definition"
  | "answer"
  | "steps"
  | "faq"
  | "comparison"
  | "specification"
  | "use_case"
  | "limitation"
  | "source"
  | "prose";

export interface ContentChunk {
  content_type: ContentType;
  entity_id: string;
  url: string;
  canonical_url: string;
  heading_path: string[];
  chunk_index: number;
  chunk_kind: ChunkKind;
  content: string;
  entity_ids: string[];
  token_count: number;
  content_hash: string;
  content_version: number;
}

export interface ChunkSource {
  contentType: ContentType;
  entityId: string;
  path: string;
  canonicalUrl?: string;
  version?: number;
  entityIds?: string[];
  /** Ordered blocks. `heading` establishes context for following blocks. */
  blocks: { heading?: string; kind?: ChunkKind; text: string }[];
}

/** Rough token estimate. Good enough for budgeting; never used for billing. */
export const estimateTokens = (text: string) => Math.ceil(text.trim().length / 4);

/** Stable, dependency-free 53-bit hash rendered as hex. */
export function hashContent(text: string): string {
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (((h2 & 0x1fffff) * 0x100000000 + (h1 >>> 0)) >>> 0).toString(16) + (h2 >>> 0).toString(16);
}

export const MAX_CHUNK_CHARS = 1200;
export const MIN_CHUNK_CHARS = 80;

/** Split long prose on sentence boundaries so chunks stay self-contained. */
function splitText(text: string, max = MAX_CHUNK_CHARS): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean ? [clean] : [];
  const sentences = clean.match(/[^.!?]+[.!?]*\s*/g) ?? [clean];
  const out: string[] = [];
  let buf = "";
  for (const s of sentences) {
    if ((buf + s).length > max && buf) {
      out.push(buf.trim());
      buf = "";
    }
    buf += s;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

export function buildChunks(source: ChunkSource): ContentChunk[] {
  const path = normalizePath(source.path);
  const canonical = source.canonicalUrl ?? absolute(path);
  const chunks: ContentChunk[] = [];
  const headingPath: string[] = [];
  let index = 0;

  for (const block of source.blocks) {
    if (block.heading) {
      headingPath.length = 0;
      headingPath.push(block.heading);
    }
    for (const piece of splitText(block.text)) {
      if (piece.length < MIN_CHUNK_CHARS && (block.kind ?? "prose") === "prose") continue;
      const withContext = headingPath.length ? `${headingPath.join(" > ")}: ${piece}` : piece;
      chunks.push({
        content_type: source.contentType,
        entity_id: source.entityId,
        url: absolute(path),
        canonical_url: canonical,
        heading_path: [...headingPath],
        chunk_index: index++,
        chunk_kind: block.kind ?? "prose",
        content: withContext,
        entity_ids: source.entityIds ?? [],
        token_count: estimateTokens(withContext),
        content_hash: hashContent(withContext),
        content_version: source.version ?? 1,
      });
    }
  }
  return chunks;
}

/**
 * Direct-answer block. Answer engines quote this verbatim, so keep it
 * factual, self-contained, and 40-60 words.
 */
export function directAnswer(input: { question: string; answer: string }): string {
  const words = input.answer.trim().split(/\s+/);
  const trimmed = words.length > 60 ? words.slice(0, 60).join(" ") + "." : input.answer.trim();
  return `${input.question} ${trimmed}`;
}

export function answerWordCountAdvice(answer: string): string | null {
  const n = answer.trim().split(/\s+/).length;
  if (n < 40) return `Direct answer is ${n} words. Aim for 40-60.`;
  if (n > 60) return `Direct answer is ${n} words. Trim to 60 or fewer.`;
  return null;
}
