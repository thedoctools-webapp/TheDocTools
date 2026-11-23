import { useMemo, useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronRight,
  ChevronDown,
  Plus,
  Trash2,
  GripVertical,
  Save,
  History,
  Star,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

import {
  useCategoryTree,
  useCategoryEngine,
  useTaxonomies,
  useCategoryVersions,
  type CategoryTreeNode,
} from "@/hooks/useCategoryEngine";
import type { Database } from "@/integrations/supabase/types";

type CategoryStatus = Database["public"]["Tables"]["category_nodes"]["Row"]["status"];
type CategoryVisibility = Database["public"]["Tables"]["category_nodes"]["Row"]["visibility"];
const CATEGORY_STATUSES: readonly CategoryStatus[] = ["draft", "published", "archived"];
const CATEGORY_VISIBILITIES: readonly CategoryVisibility[] = [
  "public", "private", "organization", "team", "internal", "hidden", "beta", "experimental",
];
const isCategoryStatus = (value: string): value is CategoryStatus =>
  new Set<string>(CATEGORY_STATUSES).has(value);
const isCategoryVisibility = (value: string): value is CategoryVisibility =>
  new Set<string>(CATEGORY_VISIBILITIES).has(value);

interface SortableRowProps {
  node: CategoryTreeNode;
  depth: number;
  expanded: Set<string>;
  toggle: (id: string) => void;
  onSelect: (id: string) => void;
  onAddChild: (parentId: string) => void;
  selectedId: string | null;
}

function SortableRow({
  node,
  depth,
  expanded,
  toggle,
  onSelect,
  onAddChild,
  selectedId,
}: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: node.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  const isOpen = expanded.has(node.id);
  const hasChildren = (node.children?.length ?? 0) > 0;
  const isSelected = selectedId === node.id;

  return (
    <div ref={setNodeRef} style={style}>
      <div
        className={`flex items-center gap-2 rounded-md border px-2 py-2 transition-colors ${
          isSelected ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40"
        }`}
        style={{ marginLeft: depth * 20 }}
      >
        <button
          className="cursor-grab touch-none text-muted-foreground hover:text-foreground"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button
          onClick={() => hasChildren && toggle(node.id)}
          className="text-muted-foreground disabled:opacity-30"
          disabled={!hasChildren}
          aria-label={isOpen ? "Collapse" : "Expand"}
        >
          {hasChildren ? (
            isOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )
          ) : (
            <span className="inline-block h-4 w-4" />
          )}
        </button>
        <button
          className="flex flex-1 items-center gap-2 text-left"
          onClick={() => onSelect(node.id)}
        >
          {node.emoji && <span aria-hidden>{node.emoji}</span>}
          <span className="font-medium">{node.display_name}</span>
          <span className="text-xs text-muted-foreground">/{node.slug}</span>
          {node.is_featured && (
            <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" aria-label="Featured" />
          )}
          <Badge variant={node.status === "published" ? "default" : "secondary"} className="ml-1">
            {node.status}
          </Badge>
          <Badge variant="outline">{node.visibility}</Badge>
          {hasChildren && (
            <span className="text-xs text-muted-foreground">
              {node.children!.length} children
            </span>
          )}
        </button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onAddChild(node.id)}
          aria-label="Add child category"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function TreeLevel({
  nodes,
  depth,
  expanded,
  toggle,
  onSelect,
  onAddChild,
  selectedId,
  onReorder,
  parentId,
}: {
  nodes: CategoryTreeNode[];
  depth: number;
  expanded: Set<string>;
  toggle: (id: string) => void;
  onSelect: (id: string) => void;
  onAddChild: (parentId: string) => void;
  selectedId: string | null;
  onReorder: (parentId: string | null, orderedIds: string[]) => void;
  parentId: string | null;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = nodes.map((n) => n.id);
    const oldIndex = ids.indexOf(active.id as string);
    const newIndex = ids.indexOf(over.id as string);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(ids, oldIndex, newIndex);
    onReorder(parentId, reordered);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={nodes.map((n) => n.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-1">
          {nodes.map((n) => (
            <div key={n.id}>
              <SortableRow
                node={n}
                depth={depth}
                expanded={expanded}
                toggle={toggle}
                onSelect={onSelect}
                onAddChild={onAddChild}
                selectedId={selectedId}
              />
              {expanded.has(n.id) && n.children && n.children.length > 0 && (
                <div className="mt-1">
                  <TreeLevel
                    nodes={n.children}
                    depth={depth + 1}
                    expanded={expanded}
                    toggle={toggle}
                    onSelect={onSelect}
                    onAddChild={onAddChild}
                    selectedId={selectedId}
                    onReorder={onReorder}
                    parentId={n.id}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

interface DetailFormState {
  display_name: string;
  slug: string;
  short_description: string;
  full_description: string;
  icon: string;
  emoji: string;
  color: string;
  status: CategoryStatus;
  visibility: CategoryVisibility;
  is_featured: boolean;
  seo_title: string;
  seo_description: string;
  seo_canonical: string;
  seo_og_image: string;
}

function NodeDetail({
  node,
  onClose,
  taxonomyCode,
}: {
  node: CategoryTreeNode | null;
  onClose: () => void;
  taxonomyCode: string;
}) {
  const { updateNode, deleteNode, moveNode } = useCategoryEngine(taxonomyCode);
  const { data: versions } = useCategoryVersions(node?.id ?? null);
  const [form, setForm] = useState<DetailFormState | null>(null);

  useEffect(() => {
    if (!node) {
      setForm(null);
      return;
    }
    const seo = (node as unknown as { seo?: Record<string, string> }).seo ?? {};
    setForm({
      display_name: node.display_name,
      slug: node.slug,
      short_description: node.short_description ?? "",
      full_description: "",
      icon: node.icon ?? "",
      emoji: node.emoji ?? "",
      color: node.color ?? "",
      status: isCategoryStatus(node.status) ? node.status : "draft",
      visibility: isCategoryVisibility(node.visibility) ? node.visibility : "public",
      is_featured: node.is_featured,
      seo_title: seo.title ?? "",
      seo_description: seo.description ?? "",
      seo_canonical: seo.canonical ?? "",
      seo_og_image: seo.og_image ?? "",
    });
  }, [node?.id]);

  if (!node || !form) return null;

  const save = () => {
    updateNode.mutate({
      id: node.id,
      patch: {
        display_name: form.display_name,
        slug: form.slug,
        short_description: form.short_description || null,
        full_description: form.full_description || null,
        icon: form.icon || null,
        emoji: form.emoji || null,
        color: form.color || null,
        status: form.status,
        visibility: form.visibility,
        is_featured: form.is_featured,
        seo: {
          title: form.seo_title,
          description: form.seo_description,
          canonical: form.seo_canonical,
          og_image: form.seo_og_image,
        },
      },
    });
  };

  return (
    <Sheet open={!!node} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{node.display_name}</SheetTitle>
          <SheetDescription>
            depth {node.depth} | {node.path}
          </SheetDescription>
        </SheetHeader>

        <Tabs defaultValue="general" className="mt-4">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="seo">SEO</TabsTrigger>
            <TabsTrigger value="visibility">Visibility</TabsTrigger>
            <TabsTrigger value="versions">
              <History className="h-4 w-4" />
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-3 mt-4">
            <div>
              <Label>Display name</Label>
              <Input
                value={form.display_name}
                onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              />
            </div>
            <div>
              <Label>Slug</Label>
              <Input
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
              />
            </div>
            <div>
              <Label>Short description</Label>
              <Textarea
                rows={2}
                value={form.short_description}
                onChange={(e) => setForm({ ...form, short_description: e.target.value })}
              />
            </div>
            <div>
              <Label>Full description</Label>
              <Textarea
                rows={4}
                value={form.full_description}
                onChange={(e) => setForm({ ...form, full_description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label>Emoji</Label>
                <Input
                  value={form.emoji}
                  onChange={(e) => setForm({ ...form, emoji: e.target.value })}
                />
              </div>
              <div>
                <Label>Icon</Label>
                <Input
                  value={form.icon}
                  placeholder="lucide name"
                  onChange={(e) => setForm({ ...form, icon: e.target.value })}
                />
              </div>
              <div>
                <Label>Color</Label>
                <Input
                  value={form.color}
                  placeholder="#5B8CFF"
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="featured"
                type="checkbox"
                checked={form.is_featured}
                onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
              />
              <Label htmlFor="featured">Featured</Label>
            </div>
          </TabsContent>

          <TabsContent value="seo" className="space-y-3 mt-4">
            <div>
              <Label>Meta title</Label>
              <Input
                value={form.seo_title}
                onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
              />
            </div>
            <div>
              <Label>Meta description</Label>
              <Textarea
                rows={3}
                value={form.seo_description}
                onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
              />
            </div>
            <div>
              <Label>Canonical URL</Label>
              <Input
                value={form.seo_canonical}
                onChange={(e) => setForm({ ...form, seo_canonical: e.target.value })}
              />
            </div>
            <div>
              <Label>OG image URL</Label>
              <Input
                value={form.seo_og_image}
                onChange={(e) => setForm({ ...form, seo_og_image: e.target.value })}
              />
            </div>
          </TabsContent>

          <TabsContent value="visibility" className="space-y-3 mt-4">
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => {
                if (isCategoryStatus(v)) setForm({ ...form, status: v });
              }}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Visibility</Label>
              <Select
                value={form.visibility}
                onValueChange={(v) => {
                  if (isCategoryVisibility(v)) setForm({ ...form, visibility: v });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">Public</SelectItem>
                  <SelectItem value="private">Private</SelectItem>
                  <SelectItem value="organization">Organization</SelectItem>
                  <SelectItem value="team">Team</SelectItem>
                  <SelectItem value="internal">Internal</SelectItem>
                  <SelectItem value="hidden">Hidden</SelectItem>
                  <SelectItem value="beta">Beta</SelectItem>
                  <SelectItem value="experimental">Experimental</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => moveNode.mutate({ nodeId: node.id, newParentId: null })}
              >
                Move to root
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="versions" className="mt-4">
            <ScrollArea className="h-[400px]">
              {(versions ?? []).map((v: { version: number; change_reason: string | null; created_at: string; id: string }) => (
                <div key={v.id} className="rounded border p-2 mb-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">v{v.version}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(v.created_at).toLocaleString()}
                    </span>
                  </div>
                  {v.change_reason && (
                    <div className="text-xs text-muted-foreground mt-1">{v.change_reason}</div>
                  )}
                </div>
              ))}
              {(!versions || versions.length === 0) && (
                <p className="text-sm text-muted-foreground">No versions yet.</p>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <div className="flex gap-2 mt-6 pt-4 border-t">
          <Button onClick={save} disabled={updateNode.isPending}>
            <Save className="h-4 w-4 mr-2" />
            Save
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (confirm(`Archive "${node.display_name}"?`)) {
                deleteNode.mutate(node.id);
                onClose();
              }
            }}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Archive
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function NewNodeDialog({
  taxonomyId,
  parentId,
  parentName,
  open,
  onOpenChange,
  taxonomyCode,
}: {
  taxonomyId: string;
  parentId: string | null;
  parentName: string;
  open: boolean;
  onOpenChange: (b: boolean) => void;
  taxonomyCode: string;
}) {
  const { createNode } = useCategoryEngine(taxonomyCode);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const submit = async () => {
    if (!name || !slug) return;
    await createNode.mutateAsync({
      taxonomy_id: taxonomyId,
      parent_id: parentId,
      slug,
      display_name: name,
    });
    setName("");
    setSlug("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New category under {parentName}</DialogTitle>
          <DialogDescription>Create a new taxonomy node.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Display name</Label>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slug) {
                  setSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-|-$/g, ""),
                  );
                }
              }}
            />
          </div>
          <div>
            <Label>Slug</Label>
            <Input value={slug} onChange={(e) => setSlug(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={createNode.isPending}>
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function CategoriesAdmin() {
  const { data: taxonomies } = useTaxonomies();
  const [taxonomyCode, setTaxonomyCode] = useState("tools");
  const activeTaxonomy = useMemo(
    () => (taxonomies ?? []).find((t: { code: string; id: string }) => t.code === taxonomyCode),
    [taxonomies, taxonomyCode],
  );

  const { tree, flat, isLoading } = useCategoryTree(taxonomyCode);
  const { reorderSiblings } = useCategoryEngine(taxonomyCode);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newParentId, setNewParentId] = useState<string | null>(null);
  const [newParentName, setNewParentName] = useState("root");
  const [newOpen, setNewOpen] = useState(false);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const selectedNode = useMemo(
    () => flat.find((n) => n.id === selectedId) ?? null,
    [flat, selectedId],
  );

  const handleReorder = (parentId: string | null, orderedIds: string[]) => {
    reorderSiblings.mutate({ parentId, orderedIds });
  };

  const openNew = (parentId: string | null, parentName: string) => {
    setNewParentId(parentId);
    setNewParentName(parentName);
    setNewOpen(true);
  };

  return (
    <div className="container max-w-6xl py-6">
      <Helmet>
        <title>Categories | Admin | DocTools</title>
        <meta name="description" content="Manage taxonomy nodes and category hierarchy." />
      </Helmet>

      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Category Taxonomy</h1>
          <p className="text-sm text-muted-foreground">
            Manage the hierarchy powering navigation, search, and SEO.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={taxonomyCode} onValueChange={setTaxonomyCode}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(taxonomies ?? []).map((t: { id: string; code: string; name: string }) => (
                <SelectItem key={t.id} value={t.code}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={() => activeTaxonomy && openNew(null, "root")}
            disabled={!activeTaxonomy}
          >
            <Plus className="h-4 w-4 mr-2" />
            New root
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading tree...</p>
      ) : tree.length === 0 ? (
        <p className="text-muted-foreground">No categories yet.</p>
      ) : (
        <TreeLevel
          nodes={tree}
          depth={0}
          expanded={expanded}
          toggle={toggle}
          onSelect={setSelectedId}
          onAddChild={(pid) => {
            const parent = flat.find((n) => n.id === pid);
            openNew(pid, parent?.display_name ?? "parent");
          }}
          selectedId={selectedId}
          onReorder={handleReorder}
          parentId={null}
        />
      )}

      <NodeDetail
        node={selectedNode}
        onClose={() => setSelectedId(null)}
        taxonomyCode={taxonomyCode}
      />

      {activeTaxonomy && (
        <NewNodeDialog
          taxonomyId={(activeTaxonomy as { id: string }).id}
          parentId={newParentId}
          parentName={newParentName}
          open={newOpen}
          onOpenChange={setNewOpen}
          taxonomyCode={taxonomyCode}
        />
      )}
    </div>
  );
}
