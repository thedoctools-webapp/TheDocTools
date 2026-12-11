// Pipelines list page: create and manage saved tool chains.
import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Workflow, Trash2, Play } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { usePipelines, useCreatePipeline, useDeletePipeline } from "@/hooks/usePipelines";
import PageSkeleton from "@/components/PageSkeleton";

export default function Pipelines() {
  const { user } = useAuth();
  const { data: pipelines = [], isLoading } = usePipelines();
  const createMut = useCreatePipeline();
  const delMut = useDeletePipeline();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");

  if (!user) {
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <Header />
        <main className="flex-1 flex items-center justify-center p-6">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>Sign in to use pipelines</CardTitle>
              <CardDescription>Chain 2 to 5 tools into a reusable workflow.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild><Link to="/login">Sign in</Link></Button>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  if (isLoading) return <PageSkeleton />;

  const submit = async () => {
    if (!name.trim()) return;
    try {
      await createMut.mutateAsync({ name: name.trim(), description: desc.trim() || undefined, tool_slugs: [] });
      toast.success("Pipeline created");
      setName(""); setDesc(""); setOpen(false);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to create");
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-5xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mb-8 flex items-center justify-between">
              <div>
                <h1 className="font-display text-3xl font-bold text-foreground flex items-center gap-2">
                  <Workflow className="h-8 w-8" /> Pipelines
                </h1>
                <p className="text-muted-foreground mt-1">
                  Chain 2 to 5 tools into a saved workflow. Run them in sequence in one click.
                </p>
              </div>
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button className="gap-2"><Plus className="h-4 w-4" /> New pipeline</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Create pipeline</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="pl-name">Name</Label>
                      <Input id="pl-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Compress then watermark" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pl-desc">Description (optional)</Label>
                      <Textarea id="pl-desc" value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={submit} disabled={!name.trim() || createMut.isPending}>Create</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            {pipelines.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center text-muted-foreground">
                  <Workflow className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p>No pipelines yet. Create your first one to chain tools together.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {pipelines.map((p) => (
                  <Card key={p.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <CardTitle className="truncate">{p.name}</CardTitle>
                          {p.description && (
                            <CardDescription className="line-clamp-2 mt-1">{p.description}</CardDescription>
                          )}
                        </div>
                        <Button
                          variant="ghost" size="icon"
                          onClick={() => {
                            if (confirm(`Delete "${p.name}"?`)) delMut.mutate(p.id);
                          }}
                          aria-label="Delete"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between">
                      <div className="flex gap-1.5">
                        {p.is_public && <Badge variant="secondary">Public</Badge>}
                        <Badge variant="outline">{p.run_count} runs</Badge>
                      </div>
                      <Button asChild size="sm" variant="outline" className="gap-1.5">
                        <Link to={`/pipelines/${p.id}`}><Play className="h-3.5 w-3.5" /> Open</Link>
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
