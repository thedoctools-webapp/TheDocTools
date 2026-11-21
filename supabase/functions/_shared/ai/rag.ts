// Wave G | Retrieval-Augmented Generation helpers.
//
// Embeds a query via the Lovable AI Gateway and pulls the top-K
// most similar chunks from an `ai_knowledge_collections` collection
// via the `match_ai_knowledge` RPC.
//
// Consumers (ai-gateway, ai-knowledge-ingest) share the embedding
// call so a switch of model happens in exactly one place.

const EMBED_URL = "https://ai.gateway.lovable.dev/v1/embeddings";
const DEFAULT_EMBEDDING_MODEL = "openai/text-embedding-3-small";
const DEFAULT_EMBEDDING_DIMS = 1536;

export interface EmbedOptions {
  model?: string;
  dimensions?: number;
}

/** Embed a single string. Returns a `number[]` of `dimensions` floats. */
export async function embedText(
  apiKey: string,
  input: string,
  opts: EmbedOptions = {},
): Promise<number[]> {
  const model = opts.model ?? DEFAULT_EMBEDDING_MODEL;
  const dimensions = opts.dimensions ?? DEFAULT_EMBEDDING_DIMS;
  const body: Record<string, unknown> = { model, input };
  // `dimensions` is only accepted on OpenAI models.
  if (model.startsWith("openai/")) body.dimensions = dimensions;

  const res = await fetch(EMBED_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`embedding_failed:${res.status}:${text.slice(0, 200)}`);
  }
  const json = await res.json();
  const vec = json?.data?.[0]?.embedding;
  if (!Array.isArray(vec)) throw new Error("embedding_response_malformed");
  return vec as number[];
}

export interface RetrievedChunk {
  id: string;
  content: string;
  source_id: string | null;
  source_title: string | null;
  metadata: Record<string, unknown>;
  similarity: number;
}

export interface RagRequest {
  collection_slug: string;
  query: string;
  top_k?: number;
  min_similarity?: number;
}

export interface RagResult {
  collection_id: string | null;
  chunks: RetrievedChunk[];
  context_block: string;
}

export interface KnowledgeAccess {
  userId: string;
  isPlatformAdmin: boolean;
}

export function canReadKnowledgeCollection(
  collection: { tenant_id: string | null; created_by: string | null },
  access: KnowledgeAccess,
): boolean {
  return collection.tenant_id === null ||
    collection.created_by === access.userId ||
    access.isPlatformAdmin;
}

/**
 * Resolve a collection by slug, embed the query, and return the top-K matches
 * plus a formatted `context_block` suitable for prepending to a system prompt.
 * Returns an empty result if the collection does not exist.
 */
export async function retrieveContext(
  admin: ReturnType<typeof import("https://esm.sh/@supabase/supabase-js@2").createClient>,
  apiKey: string,
  req: RagRequest,
  access: KnowledgeAccess,
): Promise<RagResult> {
  const topK = Math.max(1, Math.min(req.top_k ?? 5, 20));
  const minSim = req.min_similarity ?? 0;

  const { data: collectionData } = await admin
    .from("ai_knowledge_collections")
    .select("id, embedding_model, tenant_id, created_by")
    .eq("slug", req.collection_slug)
    .maybeSingle();
  const collection = collectionData as {
    id: string;
    embedding_model: string;
    tenant_id: string | null;
    created_by: string | null;
  } | null;
  if (!collection) return { collection_id: null, chunks: [], context_block: "" };
  if (!canReadKnowledgeCollection(collection, access)) {
    return { collection_id: null, chunks: [], context_block: "" };
  }

  const embedding = await embedText(apiKey, req.query, { model: collection.embedding_model });

  const matchKnowledge = admin.rpc.bind(admin) as unknown as (
    functionName: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: RetrievedChunk[] | null; error: { message: string } | null }>;
  const { data: rows, error } = await matchKnowledge("match_ai_knowledge", {
    p_collection_id: collection.id,
    p_query: embedding as unknown as string,
    p_top_k: topK,
  });
  if (error) throw new Error(`match_ai_knowledge:${error.message}`);

  const chunks = ((rows ?? []) as RetrievedChunk[]).filter((r) => r.similarity >= minSim);
  const context_block =
    chunks.length === 0
      ? ""
      : "Use ONLY the following knowledge base excerpts as ground truth. " +
        "Cite the source titles inline where relevant. If the excerpts do not " +
        "contain the answer, say so plainly.\n\n" +
        chunks
          .map((c, i) => {
            const title = c.source_title ?? c.source_id ?? `chunk-${i + 1}`;
            return `[${i + 1}] ${title}\n${c.content.trim()}`;
          })
          .join("\n\n---\n\n");

  return { collection_id: collection.id, chunks, context_block };
}

/** Split raw text into overlapping chunks suitable for embedding. */
export function chunkText(
  input: string,
  opts: { size?: number; overlap?: number } = {},
): string[] {
  const size = Math.max(200, opts.size ?? 1200);
  const overlap = Math.min(size / 2, Math.max(0, opts.overlap ?? 150));
  const clean = input.replace(/\r\n/g, "\n").replace(/\s+\n/g, "\n").trim();
  if (clean.length <= size) return clean.length > 0 ? [clean] : [];

  const chunks: string[] = [];
  let i = 0;
  while (i < clean.length) {
    const end = Math.min(clean.length, i + size);
    // Prefer to break at the last paragraph or sentence boundary.
    let cut = end;
    if (end < clean.length) {
      const window = clean.slice(i, end);
      const lastPara = window.lastIndexOf("\n\n");
      const lastPeriod = window.lastIndexOf(". ");
      const boundary = Math.max(lastPara, lastPeriod);
      if (boundary > size * 0.5) cut = i + boundary + 1;
    }
    chunks.push(clean.slice(i, cut).trim());
    if (cut >= clean.length) break;
    i = Math.max(cut - overlap, i + 1);
  }
  return chunks.filter((c) => c.length > 0);
}
