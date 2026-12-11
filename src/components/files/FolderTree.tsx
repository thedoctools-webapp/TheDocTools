// Folder tree with expand/collapse, create, rename, delete, and drop targets for moving files.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { createFolder, deleteFolder, moveFile, moveFolder, renameFolder } from "@/lib/files";
import type { FileFolder } from "@/lib/files/types";
import { Folder, FolderOpen, ChevronRight, ChevronDown, Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

interface Props {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChanged?: () => void;
}

interface Node extends FileFolder {
  children?: Node[];
}

export function FolderTree({ selectedId, onSelect, onChanged }: Props) {
  const [roots, setRoots] = useState<Node[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: userRes } = await supabase.auth.getUser();
    const uid = userRes.user?.id;
    if (!uid) return;
    const { data, error } = await supabase
      .from("file_folders")
      .select("id, owner_id, parent_id, name, path, is_system, created_at, updated_at")
      .eq("owner_id", uid)
      .order("name", { ascending: true });
    if (error) {
      toast({ title: "Load failed", description: error.message, variant: "destructive" });
      return;
    }
    const all = (data ?? []) as unknown as FileFolder[];
    const byParent = new Map<string | null, Node[]>();
    for (const f of all) {
      const key = f.parent_id;
      if (!byParent.has(key)) byParent.set(key, []);
      byParent.get(key)!.push({ ...f });
    }
    const attach = (n: Node): Node => ({ ...n, children: (byParent.get(n.id) ?? []).map(attach) });
    setRoots((byParent.get(null) ?? []).map(attach));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = (id: string) => {
    setExpanded((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const handleCreate = async (parentId: string | null) => {
    const name = window.prompt("Folder name")?.trim();
    if (!name) return;
    try {
      await createFolder(name, parentId);
      if (parentId) setExpanded((s) => new Set(s).add(parentId));
      await load();
      onChanged?.();
    } catch (e) {
      toast({ title: "Create failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  const handleRename = async (id: string, current: string) => {
    const name = window.prompt("Rename folder", current)?.trim();
    if (!name || name === current) return;
    try {
      await renameFolder(id, name);
      await load();
    } catch (e) {
      toast({ title: "Rename failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this folder? Files inside will be moved to root.")) return;
    try {
      await deleteFolder(id);
      if (selectedId === id) onSelect(null);
      await load();
      onChanged?.();
    } catch (e) {
      toast({ title: "Delete failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  const handleDrop = async (e: React.DragEvent, targetId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as { kind: "file" | "folder"; id: string };
      if (payload.kind === "file") {
        await moveFile(payload.id, targetId);
      } else if (payload.kind === "folder") {
        if (payload.id === targetId) return;
        await moveFolder(payload.id, targetId);
      }
      await load();
      onChanged?.();
    } catch (err) {
      toast({ title: "Move failed", description: (err as Error).message, variant: "destructive" });
    }
  };

  const allowDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const renderNode = (node: Node, depth: number) => {
    const isOpen = expanded.has(node.id);
    const isSel = selectedId === node.id;
    return (
      <li key={node.id}>
        <div
          className={`group flex items-center gap-1 rounded-md px-2 py-1 text-sm hover:bg-muted ${
            isSel ? "bg-muted font-medium" : ""
          }`}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData("application/json", JSON.stringify({ kind: "folder", id: node.id }));
            e.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={allowDrop}
          onDrop={(e) => handleDrop(e, node.id)}
        >
          <button
            type="button"
            className="flex h-4 w-4 items-center justify-center text-muted-foreground"
            onClick={() => toggle(node.id)}
            aria-label={isOpen ? "Collapse" : "Expand"}
          >
            {node.children && node.children.length > 0 ? (
              isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />
            ) : null}
          </button>
          <button type="button" className="flex flex-1 items-center gap-2 truncate text-left" onClick={() => onSelect(node.id)}>
            {isOpen ? <FolderOpen className="h-4 w-4 text-primary" /> : <Folder className="h-4 w-4 text-primary" />}
            <span className="truncate">{node.name}</span>
          </button>
          {/* Also shown on keyboard focus and on touch screens, which have no hover. */}
          <div className="hidden gap-1 group-hover:flex group-focus-within:flex [@media(hover:none)]:flex">
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleCreate(node.id)} aria-label="New subfolder">
              <Plus className="h-3 w-3" />
            </Button>
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleRename(node.id, node.name)} aria-label="Rename">
              <Pencil className="h-3 w-3" />
            </Button>
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleDelete(node.id)} aria-label="Delete">
              <Trash2 className="h-3 w-3 text-destructive" />
            </Button>
          </div>
        </div>
        {isOpen && node.children && node.children.length > 0 && (
          <ul>{node.children.map((c) => renderNode(c, depth + 1))}</ul>
        )}
      </li>
    );
  };

  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-2 py-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Folders</span>
        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleCreate(null)} aria-label="New folder">
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
      <ul className="py-1">
        <li>
          <button
            type="button"
            className={`flex w-full items-center gap-2 rounded-md px-3 py-1 text-left text-sm hover:bg-muted ${
              selectedId === null ? "bg-muted font-medium" : ""
            }`}
            onClick={() => onSelect(null)}
            onDragOver={allowDrop}
            onDrop={(e) => handleDrop(e, null)}
          >
            <Folder className="h-4 w-4 text-muted-foreground" />
            <span>All files</span>
          </button>
        </li>
        {roots.map((n) => renderNode(n, 0))}
      </ul>
    </div>
  );
}

export default FolderTree;
