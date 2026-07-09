// Single pipeline detail/editor: reorder steps, add/remove tools, run sequentially.
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, GripVertical, Plus, Save, Trash2, Play } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";
import PageSkeleton from "@/components/PageSkeleton";
import { usePipeline, useUpdatePipelineSteps } from "@/hooks/usePipelines";
import { allTools } from "@/lib/toolCategories";

const MAX_STEPS = 5;

export default function PipelineDetail() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const { data: pipeline, isLoading } = usePipeline(id);
  const updateMut = useUpdatePipelineSteps();

  const [slugs, setSlugs] = useState<string[] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const currentSlugs = slugs ?? pipeline?.steps?.map((s) => s.tool_slug) ?? [];
  const dirty = slugs !== null;

  const toolBySlug = useMemo(() => {
    const map = new Map<string, { title: string; href: string; description?: string }>();
    for (const t of allTools) map.set(t.href.replace(/^\//, ""), { title: t.title, href: t.href, description: t.description });
    return map;
  }, []);

  if (isLoading) return <PageSkeleton />;
  if (!pipeline) {
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">Pipeline not found.</p>
        </main>
        <Footer />
      </div>
    );
  }

  const setAt = (i: number, next: string[]) => setSlugs(next);
  const remove = (i: number) => setAt(i, currentSlugs.filter((_, idx) => idx !== i));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= currentSlugs.length) return;
    const next = [...currentSlugs];
    [next[i], next[j]] = [next[j], next[i]];
    setAt(i, next);
  };
  const add = (slug: string) => {
    if (currentSlugs.length >= MAX_STEPS) {
      toast.error(`Max ${MAX_STEPS} steps`);
      return;
    }
    setAt(currentSlugs.length, [...currentSlugs, slug]);
    setPickerOpen(false);
  };

  const save = async () => {
    if (!dirty) return;
    try {
      await updateMut.mutateAsync({ pipelineId: pipeline.id, tool_slugs: currentSlugs });
      setSlugs(null);
      toast.success("Saved");
    } catch (e: any) {
      toast.error(e.message ?? "Save failed");
    }
  };

  const run = () => {
    if (currentSlugs.length === 0) return;
    const first = toolBySlug.get(currentSlugs[0]);
    if (!first) {
      toast.error("First tool not found");
      return;
    }
    toast.info(`Opening ${first.title} - complete each step and continue.`);
    nav(first.href);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-3xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Button asChild variant="ghost" size="sm" className="mb-4 gap-1.5">
              <Link to="/pipelines"><ArrowLeft className="h-4 w-4" /> All pipelines</Link>
            </Button>

            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold truncate">{pipeline.name}</h1>
                {pipeline.description && (
                  <p className="text-muted-foreground mt-1">{pipeline.description}</p>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
                <Button variant="outline" onClick={save} disabled={!dirty || updateMut.isPending} className="gap-1.5">
                  <Save className="h-4 w-4" /> Save
                </Button>
                <Button onClick={run} disabled={currentSlugs.length === 0} className="gap-1.5">
                  <Play className="h-4 w-4" /> Run
                </Button>
              </div>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Steps ({currentSlugs.length}/{MAX_STEPS})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {currentSlugs.length === 0 && (
                  <p className="text-sm text-muted-foreground py-6 text-center">
                    No steps yet. Add tools below.
                  </p>
                )}
                {currentSlugs.map((slug, i) => {
                  const t = toolBySlug.get(slug);
                  return (
                    <div key={`${slug}-${i}`} className="flex items-center gap-2 rounded-lg border p-3">
                      <div className="flex flex-col">
                        <button
                          className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                          onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"
                        >
                          <GripVertical className="h-3 w-3" />
                        </button>
                        <button
                          className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                          onClick={() => move(i, 1)} disabled={i === currentSlugs.length - 1} aria-label="Move down"
                        >
                          <GripVertical className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="text-sm font-mono w-6 text-center text-muted-foreground">{i + 1}</div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{t?.title ?? slug}</div>
                        <div className="text-xs text-muted-foreground truncate">{t?.href ?? `/${slug}`}</div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => remove(i)} aria-label="Remove step">
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  );
                })}

                {currentSlugs.length < MAX_STEPS && (
                  <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full gap-1.5 mt-2">
                        <Plus className="h-4 w-4" /> Add tool
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="p-0 w-[--radix-popover-trigger-width]" align="start">
                      <Command>
                        <CommandInput placeholder="Search tools..." />
                        <CommandList>
                          <CommandEmpty>No tools found.</CommandEmpty>
                          <CommandGroup>
                            {allTools.slice(0, 200).map((t) => {
                              const slug = t.href.replace(/^\//, "");
                              return (
                                <CommandItem key={t.href} value={`${t.title} ${slug}`} onSelect={() => add(slug)}>
                                  <div className="flex flex-col">
                                    <span>{t.title}</span>
                                    <span className="text-xs text-muted-foreground">{t.href}</span>
                                  </div>
                                </CommandItem>
                              );
                            })}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
