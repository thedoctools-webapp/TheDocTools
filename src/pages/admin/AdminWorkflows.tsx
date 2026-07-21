// Phase 16 | Admin console for workflow definitions and live instances.
import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Save, Power } from "lucide-react";
import type { WorkflowDefinition, WorkflowInstance } from "@/lib/workflow";
import { listDefinitions } from "@/lib/workflow";

const SAMPLE_STATES = JSON.stringify(
  [
    { key: "draft", label: "Draft" },
    { key: "in_review", label: "In Review" },
    { key: "approved", label: "Approved", terminal: true },
    { key: "rejected", label: "Rejected", terminal: true },
  ],
  null,
  2,
);
const SAMPLE_TRANSITIONS = JSON.stringify(
  [
    { from: "draft", to: "in_review", action: "submit" },
    { from: "in_review", to: "approved", action: "approve" },
    { from: "in_review", to: "rejected", action: "reject" },
    { from: "in_review", to: "draft", action: "request_changes" },
  ],
  null,
  2,
);

export default function AdminWorkflows() {
  const [defs, setDefs] = useState<WorkflowDefinition[]>([]);
  const [instances, setInstances] = useState<WorkflowInstance[]>([]);
  const [slug, setSlug] = useState("");
  const [contentType, setContentType] = useState("blog_post");
  const [statesTxt, setStatesTxt] = useState(SAMPLE_STATES);
  const [transitionsTxt, setTransitionsTxt] = useState(SAMPLE_TRANSITIONS);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [d, i] = await Promise.all([
        listDefinitions(),
        supabase.from("workflow_instances").select("*").order("updated_at", { ascending: false }).limit(50),
      ]);
      setDefs(d);
      setInstances((i.data ?? []) as unknown as WorkflowInstance[]);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!slug.trim()) return toast.error("Slug required");
    try {
      const states = JSON.parse(statesTxt);
      const transitions = JSON.parse(transitionsTxt);
      const { error } = await supabase.from("workflow_definitions").insert({
        slug: slug.trim(),
        content_type: contentType.trim(),
        version: 1,
        states,
        transitions,
        active: true,
      } as never);
      if (error) throw error;
      toast.success("Workflow created");
      setSlug("");
      load();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const toggleActive = async (d: WorkflowDefinition) => {
    const { error } = await supabase.from("workflow_definitions").update({ active: !d.active } as never).eq("id", d.id);
    if (error) return toast.error(error.message);
    load();
  };

  const activeCount = useMemo(() => defs.filter((d) => d.active).length, [defs]);

  return (
    <div className="container mx-auto px-4 py-8">
      <Helmet><title>Workflows | Admin</title></Helmet>
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold">Workflow Engine</h1>
        <p className="text-sm text-muted-foreground">
          {activeCount} active / {defs.length} definitions | {instances.length} recent instances
        </p>
      </div>

      <Tabs defaultValue="definitions">
        <TabsList>
          <TabsTrigger value="definitions">Definitions</TabsTrigger>
          <TabsTrigger value="instances">Instances</TabsTrigger>
          <TabsTrigger value="new">New</TabsTrigger>
        </TabsList>

        <TabsContent value="definitions">
          <Card className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Slug</TableHead>
                  <TableHead>Content Type</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>States</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {defs.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.slug}</TableCell>
                    <TableCell>{d.content_type}</TableCell>
                    <TableCell>v{d.version}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(d.states ?? []).map((s) => (
                          <Badge key={s.key} variant="secondary">{s.label}</Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={d.active ? "default" : "outline"}>{d.active ? "on" : "off"}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="ghost" onClick={() => toggleActive(d)}>
                        <Power className="mr-1 h-3 w-3" /> Toggle
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {defs.length === 0 && !loading && (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No workflows yet</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="instances">
          <Card className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Target</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {instances.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell className="font-mono text-xs">{i.target_type}:{i.target_id.slice(0, 8)}</TableCell>
                    <TableCell><Badge>{i.current_state}</Badge></TableCell>
                    <TableCell className="text-xs">{i.assigned_to ? i.assigned_to.slice(0, 8) : "unassigned"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(i.updated_at).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="new">
          <Card className="p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Slug</label>
                <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="blog-approval" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Content type</label>
                <Input value={contentType} onChange={(e) => setContentType(e.target.value)} placeholder="blog_post" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">States (JSON)</label>
              <Textarea rows={8} value={statesTxt} onChange={(e) => setStatesTxt(e.target.value)} className="font-mono text-xs" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Transitions (JSON)</label>
              <Textarea rows={8} value={transitionsTxt} onChange={(e) => setTransitionsTxt(e.target.value)} className="font-mono text-xs" />
            </div>
            <Button onClick={create}><Plus className="mr-1 h-4 w-4" /> Create workflow</Button>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
