// Admin: Tool Catalog Console (Wave 3).
// Browse, filter, edit, and transition lifecycle state for tools.
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import SEOHead from "@/components/SEOHead";
import {
  useAdminTools,
  useUpdateAdminTool,
  useCreateAdminTool,
  useDeleteAdminTool,
  useImportBuiltInTools,
  uploadToolScreenshot,
  type AdminTool,
} from "@/hooks/admin/useToolCatalog";
import {
  useToolLifecycleEvents,
  useTransitionToolLifecycle,
  type LifecycleState,
} from "@/hooks/admin/useToolLifecycle";
import { toast } from "sonner";
import { useToolScreenshotUrl } from "@/hooks/useToolScreenshotUrl";

const LIFECYCLE_STATES: LifecycleState[] = [
  "draft",
  "internal",
  "beta",
  "public",
  "deprecated",
  "archived",
];
const VISIBILITY_STATES = ["private", "unlisted", "public"];

const lifecycleTone: Record<string, string> = {
  draft: "secondary",
  internal: "secondary",
  beta: "default",
  public: "default",
  deprecated: "outline",
  archived: "outline",
};

/** Screenshot picker: upload an image file or paste an existing URL. */
function ScreenshotField({
  slug,
  value,
  onChange,
}: {
  slug: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const screenshotUrl = useToolScreenshotUrl(value);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadToolScreenshot(slug, file);
      onChange(url);
      toast.success("Screenshot uploaded");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label>Screenshot</Label>
      <div className="flex items-center gap-3">
        {value && screenshotUrl ? (
          <img
            src={screenshotUrl}
            alt="Tool screenshot preview"
            className="h-16 w-24 rounded border object-cover"
          />
        ) : (
          <div className="flex h-16 w-24 items-center justify-center rounded border border-dashed text-[10px] text-muted-foreground">
            {value ? "Loading…" : "No image"}
          </div>
        )}
        <div className="flex-1 space-y-2">
          <Input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => pick(e.target.files?.[0])}
          />
          <Input
            value={value}
            placeholder="or paste an image URL"
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
        {value && (
          <Button variant="outline" size="sm" onClick={() => onChange("")}>
            Remove
          </Button>
        )}
      </div>
      {busy && <p className="text-xs text-muted-foreground">Uploading…</p>}
    </div>
  );
}

function LifecyclePanel({ tool }: { tool: AdminTool }) {
  const { data: events = [] } = useToolLifecycleEvents(tool.id);
  const transition = useTransitionToolLifecycle();
  const [target, setTarget] = useState<LifecycleState>("beta");
  const [reason, setReason] = useState("");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[180px]">
          <Label>Transition to</Label>
          <Select value={target} onValueChange={(v) => setTarget(v as LifecycleState)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {LIFECYCLE_STATES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1 min-w-[220px]">
          <Label>Reason (optional)</Label>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this transition happening?" />
        </div>
        <Button
          disabled={transition.isPending || target === tool.lifecycle_state}
          onClick={async () => {
            try {
              await transition.mutateAsync({
                tool_id: tool.id,
                to_state: target,
                reason: reason || undefined,
              });
              toast.success(`Transitioned to ${target}`);
              setReason("");
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
        >
          Apply transition
        </Button>
      </div>

      <div>
        <div className="text-sm font-medium mb-2">Audit trail</div>
        <div className="space-y-1 max-h-64 overflow-auto">
          {events.length === 0 && (
            <div className="text-xs text-muted-foreground">No lifecycle events yet.</div>
          )}
          {events.map((e) => (
            <div key={e.id} className="flex items-center gap-2 text-xs border rounded px-2 py-1">
              <span className="text-muted-foreground">{new Date(e.created_at).toLocaleString()}</span>
              <Badge variant="outline">{e.from_state ?? "-"}</Badge>
              <span>|</span>
              <Badge>{e.to_state}</Badge>
              {e.reason && <span className="text-muted-foreground truncate">{e.reason}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ToolEditor({ tool, onClose }: { tool: AdminTool; onClose: () => void }) {
  const update = useUpdateAdminTool();
  const [draft, setDraft] = useState<Partial<AdminTool>>(tool);

  const save = async () => {
    try {
      await update.mutateAsync({ id: tool.id, ...draft });
      toast.success("Tool updated");
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Tabs defaultValue="details" className="w-full">
      <TabsList>
        <TabsTrigger value="details">Details</TabsTrigger>
        <TabsTrigger value="lifecycle">Lifecycle</TabsTrigger>
        <TabsTrigger value="metadata">Metadata</TabsTrigger>
      </TabsList>

      <TabsContent value="details" className="space-y-3 pt-4">
        <div>
          <Label>Name</Label>
          <Input
            value={draft.name ?? ""}
            onChange={(e) => setDraft({ ...draft, name: e.target.value, title: e.target.value })}
          />
        </div>
        <div>
          <Label>Description</Label>
          <Textarea rows={3} value={draft.description ?? ""} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Category</Label>
            <Input value={draft.category_label ?? ""} onChange={(e) => setDraft({ ...draft, category_label: e.target.value })} placeholder="Organize PDF" />
          </div>
          <div>
            <Label>Pricing</Label>
            <Input value={draft.pricing ?? ""} onChange={(e) => setDraft({ ...draft, pricing: e.target.value })} placeholder="Free" />
          </div>
          <div>
            <Label>Link</Label>
            <Input value={draft.link ?? ""} onChange={(e) => setDraft({ ...draft, link: e.target.value })} placeholder="/merge-pdf" />
          </div>
          <div>
            <ScreenshotField
              slug={tool.slug}
              value={draft.screenshot_url ?? ""}
              onChange={(url) => setDraft({ ...draft, screenshot_url: url })}
            />
          </div>
          <div>
            <Label>Icon name</Label>
            <Input value={draft.icon_name ?? ""} onChange={(e) => setDraft({ ...draft, icon_name: e.target.value })} />
          </div>
          <div>
            <Label>Hero image URL</Label>
            <Input value={draft.hero_image_url ?? ""} onChange={(e) => setDraft({ ...draft, hero_image_url: e.target.value })} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Visibility</Label>
            <Select value={draft.visibility ?? "private"} onValueChange={(v) => setDraft({ ...draft, visibility: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {VISIBILITY_STATES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end gap-4">
            <div className="flex items-center gap-2">
              <Switch checked={!!draft.is_published} onCheckedChange={(v) => setDraft({ ...draft, is_published: v })} />
              <Label>Published</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={!!draft.is_featured} onCheckedChange={(v) => setDraft({ ...draft, is_featured: v })} />
              <Label>Featured</Label>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={update.isPending}>Save changes</Button>
        </div>
      </TabsContent>

      <TabsContent value="lifecycle" className="pt-4">
        <LifecyclePanel tool={tool} />
      </TabsContent>

      <TabsContent value="metadata" className="pt-4">
        <Label>metadata_jsonb</Label>
        <Textarea
          rows={12}
          className="font-mono text-xs"
          defaultValue={JSON.stringify(tool.metadata_jsonb ?? {}, null, 2)}
          onBlur={(e) => {
            try {
              const parsed = JSON.parse(e.target.value || "{}");
              setDraft({ ...draft, metadata_jsonb: parsed });
            } catch {
              toast.error("Invalid JSON - not saved to draft");
            }
          }}
        />
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={update.isPending}>Save metadata</Button>
        </div>
      </TabsContent>
    </Tabs>
  );
}

function slugify(v: string) {
  return v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function NewToolDialog() {
  const create = useCreateAdminTool();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    category_label: "",
    pricing: "Free",
    link: "",
    screenshot_url: "",
  });

  const submit = async () => {
    if (!form.name.trim()) {
      toast.error("Name is required");
      return;
    }
    const slug = form.slug.trim() || slugify(form.name);
    try {
      await create.mutateAsync({ ...form, slug, link: form.link || `/${slug}` });
      toast.success("Tool added");
      setForm({ name: "", slug: "", description: "", category_label: "", pricing: "Free", link: "", screenshot_url: "" });
      setOpen(false);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Add tool</Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>Add a tool</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Input value={form.category_label} onChange={(e) => setForm({ ...form, category_label: e.target.value })} placeholder="Organize PDF" />
            </div>
            <div>
              <Label>Pricing</Label>
              <Input value={form.pricing} onChange={(e) => setForm({ ...form, pricing: e.target.value })} />
            </div>
            <div>
              <Label>Slug</Label>
              <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="auto from name" />
            </div>
            <div>
              <Label>Link</Label>
              <Input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="/merge-pdf" />
            </div>
          </div>
          <ScreenshotField
            slug={form.slug.trim() || slugify(form.name)}
            value={form.screenshot_url}
            onChange={(url) => setForm({ ...form, screenshot_url: url })}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={create.isPending}>Add tool</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminToolCatalog() {
  const [q, setQ] = useState("");
  const [lifecycle, setLifecycle] = useState<string>("");
  const [visibility, setVisibility] = useState<string>("");
  const [editing, setEditing] = useState<AdminTool | null>(null);
  const remove = useDeleteAdminTool();
  const importTools = useImportBuiltInTools();

  const { data: tools = [], isLoading } = useAdminTools({
    q: q || undefined,
    lifecycle: lifecycle || undefined,
    visibility: visibility || undefined,
  });

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const t of tools) c[t.lifecycle_state] = (c[t.lifecycle_state] ?? 0) + 1;
    return c;
  }, [tools]);

  return (
    <div className="container mx-auto py-8 space-y-6">
      <SEOHead title="Tool Catalog | Admin" description="Manage the tool catalog, lifecycle, and publishing." />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Tool Catalog</h1>
          <p className="text-muted-foreground">Add, edit, and delete tools, and manage lifecycle and publishing.</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={importTools.isPending}
            onClick={async () => {
              try {
                const res = await importTools.mutateAsync();
                toast.success(`Imported ${res.inserted} tools (${res.skipped} already existed)`);
              } catch (e) {
                toast.error((e as Error).message);
              }
            }}
          >
            {importTools.isPending ? "Importing..." : "Import built-in tools"}
          </Button>
          <NewToolDialog />
        </div>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[220px]">
            <Label>Search</Label>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title" />
          </div>
          <div className="min-w-[180px]">
            <Label>Lifecycle</Label>
            <Select value={lifecycle || "all"} onValueChange={(v) => setLifecycle(v === "all" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="All" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {LIFECYCLE_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[180px]">
            <Label>Visibility</Label>
            <Select value={visibility || "all"} onValueChange={(v) => setVisibility(v === "all" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="All" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {VISIBILITY_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {LIFECYCLE_STATES.map((s) => (
            <Badge key={s} variant="outline">{s}: {counts[s] ?? 0}</Badge>
          ))}
        </div>
      </Card>

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr className="text-left">
                <th className="p-3">Name</th>
                <th className="p-3">Slug</th>
                <th className="p-3">Category</th>
                <th className="p-3">Pricing</th>
                <th className="p-3">Lifecycle</th>
                <th className="p-3">Published</th>
                <th className="p-3">Updated</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td className="p-4 text-muted-foreground" colSpan={8}>Loading...</td></tr>
              )}
              {!isLoading && tools.length === 0 && (
                <tr><td className="p-4 text-muted-foreground" colSpan={8}>No tools match your filters.</td></tr>
              )}
              {tools.map((t) => (
                <tr key={t.id} className="border-t">
                  <td className="p-3 font-medium">{t.name ?? t.title}</td>
                  <td className="p-3 text-muted-foreground">{t.slug}</td>
                  <td className="p-3 text-muted-foreground">{t.category_label ?? "-"}</td>
                  <td className="p-3">{t.pricing ?? "-"}</td>
                  <td className="p-3">
                    <Badge variant={(lifecycleTone[t.lifecycle_state] as never) ?? "outline"}>{t.lifecycle_state}</Badge>
                  </td>
                  <td className="p-3">{t.is_published ? "Yes" : "No"}</td>
                  <td className="p-3 text-muted-foreground">{new Date(t.updated_at).toLocaleDateString()}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <Button size="sm" variant="outline" onClick={() => setEditing(t)}>Manage</Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-2 text-destructive"
                      disabled={remove.isPending}
                      onClick={async () => {
                        if (!window.confirm(`Delete "${t.name ?? t.title}"?`)) return;
                        try {
                          await remove.mutateAsync(t.id);
                          toast.success("Tool deleted");
                        } catch (e) {
                          toast.error((e as Error).message);
                        }
                      }}
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editing?.title}</DialogTitle>
          </DialogHeader>
          {editing && <ToolEditor tool={editing} onClose={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
