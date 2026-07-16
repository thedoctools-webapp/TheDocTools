// Minimal file browser: lists a user's file assets and offers download / delete.
import { useState } from "react";
import { useFileAssets } from "@/hooks/useFileAssets";
import { getDownloadUrl } from "@/lib/files";
import { Button } from "@/components/ui/button";
import { Download, Trash2, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { FilePreview } from "./FilePreview";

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
  const { assets, loading, error, remove } = useFileAssets(folderId);
  const [busy, setBusy] = useState<string | null>(null);

  const handleDownload = async (id: string) => {
    try {
      setBusy(id);
      const url = await getDownloadUrl(id);
      window.open(url, "_blank", "noopener,noreferrer");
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
    <ul className="divide-y divide-border rounded-md border border-border">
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
  );
}

export default FileBrowser;
