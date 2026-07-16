// Contextual toolbar shown when files are multi-selected in FileBrowser.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FolderInput, Loader2, Tag, Trash2, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { bulkDelete, bulkMove, bulkTag } from "@/lib/files/bulk";

interface Props {
  selectedIds: string[];
  onClear: () => void;
  onChanged: () => void;
  currentFolderId?: string | null;
}

export function BulkActionsBar({ selectedIds, onClear, onChanged, currentFolderId = null }: Props) {
  const [busy, setBusy] = useState(false);
  const [showMove, setShowMove] = useState(false);
  const [showTag, setShowTag] = useState(false);
  const [folderInput, setFolderInput] = useState("");
  const [tagInput, setTagInput] = useState("");

  if (selectedIds.length === 0) return null;

  const run = async (fn: () => Promise<unknown>, label: string) => {
    setBusy(true);
    try {
      await fn();
      toast({ title: label });
      onChanged();
      onClear();
    } catch (e) {
      toast({ title: `${label} failed`, description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
      <span className="font-medium">{selectedIds.length} selected</span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => setShowMove((v) => !v)}>
          <FolderInput className="mr-1 h-4 w-4" /> Move
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => setShowTag((v) => !v)}>
          <Tag className="mr-1 h-4 w-4" /> Tag
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={busy}
          onClick={() => {
            if (confirm(`Move ${selectedIds.length} file(s) to trash?`)) {
              void run(() => bulkDelete(selectedIds, false), "Moved to trash");
            }
          }}
        >
          {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1 h-4 w-4" />}
          Delete
        </Button>
        <Button size="sm" variant="ghost" onClick={onClear}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {showMove && (
        <div className="flex w-full items-center gap-2 pt-2">
          <Input
            placeholder="Folder ID (leave empty for root)"
            value={folderInput}
            onChange={(e) => setFolderInput(e.target.value)}
            className="h-8"
          />
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              run(
                () => bulkMove(selectedIds, folderInput.trim() ? folderInput.trim() : null),
                "Moved",
              )
            }
          >
            Move
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || currentFolderId === null}
            onClick={() => run(() => bulkMove(selectedIds, null), "Moved to root")}
          >
            To root
          </Button>
        </div>
      )}

      {showTag && (
        <div className="flex w-full items-center gap-2 pt-2">
          <Input
            placeholder="Tags (comma separated)"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            className="h-8"
          />
          <Button
            size="sm"
            disabled={busy || !tagInput.trim()}
            onClick={() => {
              const tags = tagInput
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean);
              void run(() => bulkTag(selectedIds, tags, "add"), "Tagged");
              setTagInput("");
            }}
          >
            Add
          </Button>
        </div>
      )}
    </div>
  );
}

export default BulkActionsBar;
