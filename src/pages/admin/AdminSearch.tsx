// Phase 15 | Admin search console — synonyms, stopwords, query analytics.
import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Trash2 } from "lucide-react";

interface Synonym { id: string; term: string; synonyms: string[]; locale: string | null }
interface Stopword { id: string; word: string; locale: string | null }
interface QueryLog { id: string; query: string; results_count: number | null; created_at: string }

export default function AdminSearch() {
  const [syns, setSyns] = useState<Synonym[]>([]);
  const [stops, setStops] = useState<Stopword[]>([]);
  const [queries, setQueries] = useState<QueryLog[]>([]);
  const [newTerm, setNewTerm] = useState("");
  const [newSyns, setNewSyns] = useState("");
  const [newStop, setNewStop] = useState("");

  const loadAll = async () => {
    const [s, w, q] = await Promise.all([
      supabase.from("search_synonyms").select("*").order("term").limit(200),
      supabase.from("search_stopwords").select("*").order("word").limit(200),
      supabase.from("search_query_log").select("id,query,results_count,created_at").order("created_at", { ascending: false }).limit(50),
    ]);
    setSyns((s.data ?? []) as any);
    setStops((w.data ?? []) as any);
    setQueries((q.data ?? []) as any);
  };
  useEffect(() => { loadAll(); }, []);

  const addSynonym = async () => {
    if (!newTerm.trim() || !newSyns.trim()) return;
    const list = newSyns.split(",").map((s) => s.trim()).filter(Boolean);
    const { error } = await supabase.from("search_synonyms").insert({ term: newTerm.trim(), synonyms: list } as any);
    if (error) return toast.error(error.message);
    toast.success("Synonym added");
    setNewTerm(""); setNewSyns(""); loadAll();
  };
  const delSynonym = async (id: string) => {
    await supabase.from("search_synonyms").delete().eq("id", id);
    loadAll();
  };
  const addStopword = async () => {
    if (!newStop.trim()) return;
    const { error } = await supabase.from("search_stopwords").insert({ word: newStop.trim().toLowerCase() } as any);
    if (error) return toast.error(error.message);
    setNewStop(""); loadAll();
  };
  const delStopword = async (id: string) => {
    await supabase.from("search_stopwords").delete().eq("id", id);
    loadAll();
  };

  const reindex = async () => {
    const { error } = await supabase.from("search_reindex_jobs").insert({ status: "queued", kind: "all" } as any);
    if (error) return toast.error(error.message);
    toast.success("Reindex job queued");
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <Helmet><title>Search Console | Admin</title></Helmet>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold">Search Console</h1>
          <p className="text-sm text-muted-foreground">Synonyms, stopwords, and query analytics.</p>
        </div>
        <Button onClick={reindex}>Queue reindex</Button>
      </div>

      <Tabs defaultValue="synonyms">
        <TabsList>
          <TabsTrigger value="synonyms">Synonyms</TabsTrigger>
          <TabsTrigger value="stopwords">Stopwords</TabsTrigger>
          <TabsTrigger value="queries">Recent queries</TabsTrigger>
        </TabsList>

        <TabsContent value="synonyms">
          <Card className="p-4">
            <div className="mb-4 flex gap-2">
              <Input value={newTerm} onChange={(e) => setNewTerm(e.target.value)} placeholder="term (e.g. pdf)" />
              <Input value={newSyns} onChange={(e) => setNewSyns(e.target.value)} placeholder="synonyms, comma, separated" />
              <Button onClick={addSynonym}>Add</Button>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Term</TableHead><TableHead>Synonyms</TableHead><TableHead className="w-16" /></TableRow></TableHeader>
              <TableBody>
                {syns.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.term}</TableCell>
                    <TableCell><div className="flex flex-wrap gap-1">{s.synonyms.map((x) => <Badge key={x} variant="secondary">{x}</Badge>)}</div></TableCell>
                    <TableCell><Button size="icon" variant="ghost" aria-label={`Delete synonym ${s.term}`} onClick={() => delSynonym(s.id)}><Trash2 className="h-4 w-4" /></Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="stopwords">
          <Card className="p-4">
            <div className="mb-4 flex gap-2">
              <Input value={newStop} onChange={(e) => setNewStop(e.target.value)} placeholder="word to ignore" />
              <Button onClick={addStopword}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {stops.map((s) => (
                <Badge key={s.id} variant="outline" className="cursor-pointer" onClick={() => delStopword(s.id)}>
                  {s.word} <Trash2 className="ml-1 h-3 w-3" />
                </Badge>
              ))}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="queries">
          <Card className="p-4">
            <Table>
              <TableHeader><TableRow><TableHead>Query</TableHead><TableHead>Results</TableHead><TableHead>When</TableHead></TableRow></TableHeader>
              <TableBody>
                {queries.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-medium">{q.query}</TableCell>
                    <TableCell>{q.results_count ?? 0}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{new Date(q.created_at).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
