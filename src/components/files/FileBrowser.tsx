// Minimal file browser: lists a user's file assets, supports multi-select, download / delete, bulk ops.
import { useMemo, useState } from "react";
import { useFileAssets } from "@/hooks/useFileAssets";
import { getDownloadUrl } from "@/lib/files";
import { saveBrowserDownload } from "@/lib/files/download";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Download, Trash2, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { FilePreview } from "./FilePreview";
import { BulkActionsBar } from "./BulkActionsBar";

interface Props {
  folderId?: string | null;
}

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function FileBrowser({ folderId = null }: Props) {
  const { assets, loading, error, remove, refresh } = useFileAssets(folderId);
  const [busy, setBusy] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const allChecked = useMemo(
    () => assets.length > 0 && assets.every((a) => selected.has(a.id)),
    [assets, selected],
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected((prev) =>
      prev.size === assets.length ? new Set() : new Set(assets.map((a) => a.id)),
    );

  const handleDownload = async (id: string) => {
    try {
      setBusy(id);
      const asset = assets.find((item) => item.id === id);
      const url = await getDownloadUrl(id);
      saveBrowserDownload(url, asset?.display_name || asset?.original_name || "download");
    } catch (e) {
      toast({ title: "Download failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setBusy(id);
      await remove(id, false);
      toast({ title: "File deleted" });
    } catch (e) {
      toast({ title: "Delete failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading files...
      </div>
    );
  }
  if (error) return <div className="py-6 text-sm text-destructive">{error}</div>;
  if (assets.length === 0) {
    return <div className="rounded-md border border-dashed border-border py-10 text-center text-sm text-muted-foreground">No files yet</div>;
  }

  return (
    <div className="space-y-3">
      <BulkActionsBar
        selectedIds={Array.from(selected)}
        onClear={() => setSelected(new Set())}
        onChanged={() => refresh()}
        currentFolderId={folderId}
      />
      <ul className="divide-y divide-border rounded-md border border-border">
        <li className="flex items-center gap-3 px-3 py-2 text-xs uppercase text-muted-foreground">
          <Checkbox checked={allChecked} onCheckedChange={toggleAll} aria-label="Select all" />
          <span>Select all</span>
        </li>
        {assets.map((a) => (
          <li
            key={a.id}
            className="flex items-center gap-3 px-3 py-2 text-sm"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("application/json", JSON.stringify({ kind: "file", id: a.id }));
              e.dataTransfer.effectAllowed = "move";
            }}
          >
            <Checkbox
              checked={selected.has(a.id)}
              onCheckedChange={() => toggle(a.id)}
              aria-label={`Select ${a.display_name || a.original_name}`}
            />
            <FilePreview asset={a} size={44} />

            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{a.display_name || a.original_name}</div>
              <div className="text-xs text-muted-foreground">
                {formatBytes(a.size_bytes)} | {new Date(a.created_at).toLocaleString()}
                {a.virus_scan_status === "infected" && <span className="ml-2 text-destructive">quarantined</span>}
              </div>
            </div>
            <Button size="sm" variant="ghost" disabled={busy === a.id || a.status !== "active"} onClick={() => handleDownload(a.id)}>
              <Download className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" disabled={busy === a.id} onClick={() => handleDelete(a.id)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default FileBrowser;
