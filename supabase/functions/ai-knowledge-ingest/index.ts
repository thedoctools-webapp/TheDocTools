// Wave G | RAG document ingestion.
//
// POST { collection_slug, source_id?, source_title?, content, metadata?, replace? }
// - Splits `content` into overlapping chunks
// - Embeds each chunk via the Lovable AI Gateway
// - Inserts rows into `ai_knowledge_chunks`
//
// Admin-only. Uses the service role client after verifying the caller has
// the `admin` app_role.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { chunkText, embedText } from "../_shared/ai/rag.ts";
import { createOtelLogger, parseTraceparent } from "../_shared/logger.ts";
import { hasVerifiedAdminSession } from "../_shared/security-boundaries.ts";


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-request-id, traceparent",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface IngestBody {
  collection_slug: string;
  source_id?: string;
  source_title?: string;
  content: string;
  metadata?: Record<string, unknown>;
  chunk_size?: number;
  chunk_overlap?: number;
  /** When true, delete all existing chunks with the same source_id first. */
  replace?: boolean;
}

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, { status: 405 });

  const traceCtx = parseTraceparent(req.headers.get("traceparent"));
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const logger = createOtelLogger({
    serviceName: "ai-knowledge-ingest",
    traceId: traceCtx.traceId,
    spanId: traceCtx.spanId,
    attributes: { request_id: requestId },
  });

  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) return json({ error: "missing_lovable_api_key" }, { status: 500 });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "unauthorized" }, { status: 401 });

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const { data: authData, error: authErr } = await admin.auth.getUser(authHeader.slice(7));
  if (authErr || !authData.user) return json({ error: "unauthorized" }, { status: 401 });

  const { data: isAdmin } = await admin.rpc("has_role", {
    _user_id: authData.user.id,
    _role: "admin",
  });
  if (!hasVerifiedAdminSession(Boolean(isAdmin), authHeader)) {
    return json({ error: "forbidden" }, { status: 403 });
  }

  let body: IngestBody;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, { status: 400 }); }
  if (!body.collection_slug || typeof body.content !== "string" || body.content.length < 10) {
    return json({ error: "invalid_body" }, { status: 400 });
  }

  const { data: collection } = await admin
    .from("ai_knowledge_collections")
    .select("id, embedding_model")
    .eq("slug", body.collection_slug)
    .maybeSingle();
  if (!collection) return json({ error: "collection_not_found" }, { status: 404 });

  if (body.replace && body.source_id) {
    await admin
      .from("ai_knowledge_chunks")
      .delete()
      .eq("collection_id", collection.id)
      .eq("source_id", body.source_id);
  }

  const chunks = chunkText(body.content, {
    size: body.chunk_size,
    overlap: body.chunk_overlap,
  });
  if (chunks.length === 0) return json({ error: "empty_content" }, { status: 400 });

  const rows: Array<Record<string, unknown>> = [];
  for (const chunk of chunks) {
    let embedding: number[];
    try {
      embedding = await embedText(apiKey, chunk, { model: collection.embedding_model });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error("embedding_failed", { error: message });
      return json({ error: "embedding_failed", details: message }, { status: 502 });
    }
    rows.push({
      collection_id: collection.id,
      source_id: body.source_id ?? null,
      source_title: body.source_title ?? null,
      content: chunk,
      embedding: embedding as unknown as string,
      metadata: body.metadata ?? {},
      token_count: Math.ceil(chunk.length / 4),
    });
  }

  const { error: insErr } = await admin.from("ai_knowledge_chunks").insert(rows);
  if (insErr) {
    logger.error("chunk_insert_failed", { error: insErr.message });
    return json({ error: "chunk_insert_failed", details: insErr.message }, { status: 500 });
  }

  logger.info("ingest_completed", {
    collection: body.collection_slug,
    source_id: body.source_id,
    chunks: rows.length,
  });
  return json({
    collection_id: collection.id,
    chunks_ingested: rows.length,
  });
});
