import { z } from "zod";

// Portable draft contract, not yet connected to the live article write path.
export function isSafeContentUrl(value: string): boolean {
  if (!value || value !== value.trim() || /[\s\u0000-\u001f\u007f\\]/u.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  if (value.startsWith("#")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const text = z.string().max(100_000);
const url = z.string().max(2048).refine(isSafeContentUrl, "Use an HTTP(S) URL, local path, or fragment.");
const base = { id: z.uuid() };
const block = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("paragraph"), content: text }).strict(),
  z.object({ ...base, type: z.literal("heading"), level: z.number().int().min(1).max(6), content: text }).strict(),
  z.object({ ...base, type: z.literal("quote"), content: text, citation: z.string().max(1000).optional() }).strict(),
  z.object({ ...base, type: z.literal("list"), ordered: z.boolean(), items: z.array(text).max(1000) }).strict(),
  z.object({ ...base, type: z.literal("code"), content: text, language: z.string().max(50).optional() }).strict(),
  z.object({ ...base, type: z.literal("image"), src: url, alt: z.string().max(2000), caption: z.string().max(2000).optional() }).strict(),
  z.object({ ...base, type: z.literal("divider") }).strict(),
]);

export const articleDocumentSchema = z.object({
  schemaVersion: z.literal(1),
  blocks: z.array(block).max(1000),
}).strict().superRefine((document, ctx) => {
  const ids = new Set<string>();
  document.blocks.forEach((item, index) => {
    if (ids.has(item.id)) ctx.addIssue({ code: "custom", path: ["blocks", index, "id"], message: "Block identifiers must be unique." });
    ids.add(item.id);
  });
  if (JSON.stringify(document).length > 2_000_000) {
    ctx.addIssue({ code: "custom", message: "Article document exceeds the draft size limit." });
  }
});

export type ArticleDocument = z.infer<typeof articleDocumentSchema>;
export type ArticleBlock = ArticleDocument["blocks"][number];

export function parseArticleDocument(input: unknown): ArticleDocument {
  return articleDocumentSchema.parse(input);
}