// P22 admin: create/edit/publish changelog entries.
import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { NotebookPen, Plus, Trash2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useAllChangelog,
  useSaveChangelog,
  useDeleteChangelog,
  type ChangelogEntry,
} from "@/hooks/useChangelog";

type Draft = Partial<ChangelogEntry> & { itemsText: string };

const emptyDraft: Draft = {
  version: "",
  title: "",
  tag: "Feature",
  status: "draft",
  released_at: null,
  sort_order: 0,
  body_mdx: "",
  itemsText: "",
};

function toDraft(e: ChangelogEntry): Draft {
  return { ...e, itemsText: (e.items ?? []).join("\n") };
}

export default function AdminChangelog() {
  const list = useAllChangelog();
  const save = useSaveChangelog();
  const del = useDeleteChangelog();
  const [draft, setDraft] = useState<Draft>(emptyDraft);

  const entries = list.data ?? [];
  const editing = useMemo(() => !!draft.id, [draft.id]);

  const submit = () => {
    if (!draft.version || !draft.title) {
      toast.error("Version and title are required");
      return;
    }
    const items = (draft.itemsText ?? "")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    save.mutate(
      {
        id: draft.id,
        version: draft.version!,
        title: draft.title!,
        tag: draft.tag,
        items,
        body_mdx: draft.body_mdx,
        status: draft.status,
        released_at: draft.released_at || null,
        sort_order: Number(draft.sort_order ?? 0),
      },
      {
        onSuccess: () => {
          toast.success(editing ? "Entry updated" : "Entry created");
          setDraft(emptyDraft);
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Save failed"),
      },
    );
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Changelog editor | DocTools Admin</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <Header />
      <main className="flex-1">
        <section className="border-b bg-muted/30">
          <div className="container max-w-5xl py-10">
            <div className="flex items-center gap-3">
              <NotebookPen className="h-6 w-6 text-primary" />
              <h1 className="font-display text-3xl font-bold">Changelog editor</h1>
            </div>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              Draft, schedule, and publish release notes shown on the public /changelog page.
            </p>
          </div>
        </section>

        <section className="container max-w-5xl space-y-8 py-10">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{editing ? "Edit entry" : "New entry"}</CardTitle>
              <CardDescription>
                Published entries appear immediately on the public changelog page.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Version</Label>
                <Input
                  placeholder="v1.5.0"
                  value={draft.version ?? ""}
                  onChange={(e) => setDraft({ ...draft, version: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Title</Label>
                <Input
                  placeholder="Editorial calendar and DB changelog"
                  value={draft.title ?? ""}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Tag</Label>
                <Select
                  value={draft.tag ?? "Feature"}
                  onValueChange={(v) => setDraft({ ...draft, tag: v })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Feature", "Fix", "Security", "Improvement", "Breaking"].map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={draft.status ?? "draft"}
                  onValueChange={(v) => setDraft({ ...draft, status: v as ChangelogEntry["status"] })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Released at</Label>
                <Input
                  type="datetime-local"
                  value={draft.released_at ? draft.released_at.slice(0, 16) : ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      released_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Sort order</Label>
                <Input
                  type="number"
                  value={draft.sort_order ?? 0}
                  onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Bullet items (one per line)</Label>
                <Textarea
                  rows={4}
                  placeholder="Improved PDF split accuracy&#10;New editorial calendar"
                  value={draft.itemsText}
                  onChange={(e) => setDraft({ ...draft, itemsText: e.target.value })}
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Long-form notes (optional)</Label>
                <Textarea
                  rows={4}
                  value={draft.body_mdx ?? ""}
                  onChange={(e) => setDraft({ ...draft, body_mdx: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                {editing && (
                  <Button variant="ghost" onClick={() => setDraft(emptyDraft)}>Cancel</Button>
                )}
                <Button onClick={submit} disabled={save.isPending}>
                  <Plus className="mr-1 h-4 w-4" /> {editing ? "Save changes" : "Create entry"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold">All entries</h2>
            {list.isLoading ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
            ) : entries.length === 0 ? (
              <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                No entries yet. Create the first one above.
              </p>
            ) : (
              entries.map((e) => (
                <Card key={e.id}>
                  <CardHeader className="flex flex-row items-start justify-between space-y-0">
                    <div>
                      <CardTitle className="text-sm">
                        <span className="font-mono">{e.version}</span>
                        <span className="ml-2 font-normal text-muted-foreground">{e.title}</span>
                      </CardTitle>
                      <CardDescription className="mt-1 flex items-center gap-2">
                        <Badge variant="outline">{e.tag}</Badge>
                        <Badge variant={e.status === "published" ? "default" : "secondary"}>{e.status}</Badge>
                        <span>{e.released_at ? new Date(e.released_at).toLocaleDateString() : "unreleased"}</span>
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setDraft(toDraft(e))}>Edit</Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (confirm(`Delete ${e.version}?`)) {
                            del.mutate(e.id, {
                              onSuccess: () => toast.success("Deleted"),
                              onError: (err) => toast.error(err instanceof Error ? err.message : "Delete failed"),
                            });
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>
                </Card>
              ))
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
