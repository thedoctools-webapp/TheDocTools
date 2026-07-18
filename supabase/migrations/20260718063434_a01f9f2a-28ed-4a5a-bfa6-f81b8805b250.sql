
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE public.ai_knowledge_collections (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  embedding_model TEXT NOT NULL DEFAULT 'openai/text-embedding-3-small',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.ai_knowledge_collections TO authenticated;
GRANT ALL ON public.ai_knowledge_collections TO service_role;
ALTER TABLE public.ai_knowledge_collections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read collections" ON public.ai_knowledge_collections
  FOR SELECT TO authenticated
  USING (tenant_id IS NULL OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin manage collections" ON public.ai_knowledge_collections
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.ai_knowledge_chunks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  collection_id UUID NOT NULL REFERENCES public.ai_knowledge_collections(id) ON DELETE CASCADE,
  source_id TEXT,
  source_title TEXT,
  content TEXT NOT NULL,
  embedding vector(1536) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  token_count INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.ai_knowledge_chunks TO authenticated;
GRANT ALL ON public.ai_knowledge_chunks TO service_role;
ALTER TABLE public.ai_knowledge_chunks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read chunks" ON public.ai_knowledge_chunks
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.ai_knowledge_collections c
    WHERE c.id = collection_id
      AND (c.tenant_id IS NULL OR public.has_role(auth.uid(), 'admin'))
  ));
CREATE POLICY "admin manage chunks" ON public.ai_knowledge_chunks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX ai_knowledge_chunks_embedding_idx
  ON public.ai_knowledge_chunks
  USING hnsw (embedding vector_cosine_ops);
CREATE INDEX ai_knowledge_chunks_collection_idx
  ON public.ai_knowledge_chunks (collection_id);

CREATE OR REPLACE FUNCTION public.match_ai_knowledge(
  p_collection_id UUID,
  p_query vector(1536),
  p_top_k INTEGER DEFAULT 5
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  source_id TEXT,
  source_title TEXT,
  metadata JSONB,
  similarity FLOAT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.content,
    c.source_id,
    c.source_title,
    c.metadata,
    1 - (c.embedding <=> p_query) AS similarity
  FROM public.ai_knowledge_chunks c
  WHERE c.collection_id = p_collection_id
  ORDER BY c.embedding <=> p_query
  LIMIT GREATEST(1, LEAST(p_top_k, 20));
$$;

CREATE TRIGGER update_ai_knowledge_collections_updated_at
  BEFORE UPDATE ON public.ai_knowledge_collections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
