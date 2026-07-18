// Wave G | Admin: knowledge collections + document ingestion for RAG.
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";

interface Collection {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  tenant_id: string | null;
  embedding_model: string;
  created_at: string;
}

interface ChunkCount { collection_id: string; count: number; }

export default function AdminAiKnowledge() {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [ingestFor, setIngestFor] = useState<Collection | null>(null);

  const { data: collections = [], isLoading } = useQuery({
    queryKey: ["ai-knowledge-collections"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_knowledge_collections")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Collection[];
    },
  });

  const { data: counts = [] } = useQuery({
    queryKey: ["ai-knowledge-counts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_knowledge_chunks")
        .select("collection_id");
      if (error) throw error;
      const map = new Map<string, number>();
      (data ?? []).forEach((r: { collection_id: string }) => {
        map.set(r.collection_id, (map.get(r.collection_id) ?? 0) + 1);
      });
      return Array.from(map.entries()).map(([collection_id, count]) => ({
        collection_id, count,
      })) as ChunkCount[];
    },
    refetchInterval: 10000,
  });

  const create = useMutation({
    mutationFn: async (values: { slug: string; name: string; description: string }) => {
      const { error } = await supabase.from("ai_knowledge_collections").insert({
        slug: values.slug,
        name: values.name,
        description: values.description || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Collection created");
      qc.invalidateQueries({ queryKey: ["ai-knowledge-collections"] });
      setCreateOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ai_knowledge_collections").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Collection deleted");
      qc.invalidateQueries({ queryKey: ["ai-knowledge-collections"] });
      qc.invalidateQueries({ queryKey: ["ai-knowledge-counts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const chunkCountFor = (id: string) =>
    counts.find((c) => c.collection_id === id)?.count ?? 0;

  return (
    <div className="container mx-auto py-8 space-y-6">
      <SEOHead
        title="AI Knowledge | Admin"
        description="Manage knowledge collections used for retrieval-augmented generation."
      />
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">AI Knowledge Base</h1>
          <p className="text-muted-foreground">
            Collections of embedded documents used to ground AI responses. Pass
            <code className="mx-1">rag.collection_slug</code> in an ai-gateway
            request to retrieve context.
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button>New collection</Button>
          </DialogTrigger>
          <CreateDialog onSubmit={(v) => create.mutate(v)} />
        </Dialog>
      </div>

      {isLoading && <p>Loading...</p>}

      <div className="grid gap-3">
        {collections.map((c) => (
          <Card key={c.id} className="p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{c.name}</span>
                <Badge variant="outline" className="font-mono text-xs">{c.slug}</Badge>
                {c.tenant_id && <Badge variant="secondary">tenant</Badge>}
              </div>
              {c.description && (
                <p className="text-sm text-muted-foreground truncate">{c.description}</p>
              )}
              <p className="text-xs text-muted-foreground mt-1">
                {chunkCountFor(c.id)} chunks | {c.embedding_model}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={() => setIngestFor(c)}>
                Ingest
              </Button>
              <Button
                variant="ghost" size="sm"
                onClick={() => {
                  if (confirm(`Delete collection "${c.name}" and all its chunks?`)) {
                    remove.mutate(c.id);
                  }
                }}
              >
                Delete
              </Button>
            </div>
          </Card>
        ))}
        {collections.length === 0 && !isLoading && (
          <p className="text-muted-foreground">No collections yet. Create one to start ingesting documents.</p>
        )}
      </div>

      {ingestFor && (
        <IngestDialog
          collection={ingestFor}
          onClose={() => {
            setIngestFor(null);
            qc.invalidateQueries({ queryKey: ["ai-knowledge-counts"] });
          }}
        />
      )}
    </div>
  );
}

function CreateDialog({
  onSubmit,
}: { onSubmit: (v: { slug: string; name: string; description: string }) => void }) {
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>New knowledge collection</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <div>
          <Label>Slug</Label>
          <Input
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
            placeholder="product-docs"
          />
        </div>
        <div>
          <Label>Name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Product documentation" />
        </div>
        <div>
          <Label>Description</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What lives in this collection?"
          />
        </div>
        <Button
          onClick={() => onSubmit({ slug, name, description })}
          disabled={!slug || !name}
          className="w-full"
        >
          Create
        </Button>
      </div>
    </DialogContent>
  );
}

function IngestDialog({
  collection, onClose,
}: { collection: Collection; onClose: () => void }) {
  const [sourceId, setSourceId] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [replace, setReplace] = useState(true);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!content.trim() || content.length < 10) {
      toast.error("Content is too short");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-knowledge-ingest", {
        body: {
          collection_slug: collection.slug,
          source_id: sourceId || undefined,
          source_title: title || undefined,
          content,
          replace,
        },
      });
      if (error) throw error;
      toast.success(`Ingested ${data.chunks_ingested} chunks`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Ingest into {collection.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Source ID</Label>
              <Input
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                placeholder="doc-2026-onboarding"
              />
            </div>
            <div>
              <Label>Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Onboarding guide"
              />
            </div>
          </div>
          <div>
            <Label>Content</Label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={12}
              placeholder="Paste plain-text document content here. It will be chunked, embedded, and stored."
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => setReplace(e.target.checked)}
            />
            Replace existing chunks with the same Source ID
          </label>
          <Button onClick={submit} disabled={busy} className="w-full">
            {busy ? "Ingesting..." : "Ingest document"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
