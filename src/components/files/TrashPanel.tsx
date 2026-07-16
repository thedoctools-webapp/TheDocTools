// Trash view: list soft-deleted files with restore / purge actions.
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useTrash } from "@/hooks/useTrash";

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function TrashPanel() {
  const { items, loading, error, restore, purge, restoreMany, purgeMany } = useTrash();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const allChecked = useMemo(
    () => items.length > 0 && items.every((i) => selected.has(i.id)),
    [items, selected],
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected((prev) => (prev.size === items.length ? new Set() : new Set(items.map((i) => i.id))));

  const runBulk = async (fn: (ids: string[]) => Promise<void>, label: string) => {
    if (selected.size === 0) return;
    setBusy(true);
    try {
      await fn(Array.from(selected));
      setSelected(new Set());
      toast({ title: label });
    } catch (e) {
      toast({ title: `${label} failed`, description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading trash...
      </div>
    );
  }
  if (error) return <div className="py-6 text-sm text-destructive">{error}</div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm text-muted-foreground">
          {items.length} item{items.length === 1 ? "" : "s"} in trash
          {selected.size > 0 ? ` | ${selected.size} selected` : ""}
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy || selected.size === 0}
            onClick={() => runBulk(restoreMany, "Restored")}
          >
            <RotateCcw className="mr-1 h-4 w-4" /> Restore
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={busy || selected.size === 0}
            onClick={() => {
              if (confirm(`Permanently delete ${selected.size} file(s)? This cannot be undone.`)) {
                void runBulk(purgeMany, "Purged");
              }
            }}
          >
            <Trash2 className="mr-1 h-4 w-4" /> Purge
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-md border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
          Trash is empty
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          <li className="flex items-center gap-3 px-3 py-2 text-xs uppercase text-muted-foreground">
            <Checkbox checked={allChecked} onCheckedChange={toggleAll} aria-label="Select all" />
            <span>Select all</span>
          </li>
          {items.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <Checkbox
                checked={selected.has(a.id)}
                onCheckedChange={() => toggle(a.id)}
                aria-label={`Select ${a.display_name || a.original_name}`}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{a.display_name || a.original_name}</div>
                <div className="text-xs text-muted-foreground">
                  {formatBytes(a.size_bytes)} | deleted{" "}
                  {a.deleted_at ? new Date(a.deleted_at).toLocaleString() : "recently"}
                </div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => restore(a.id)}>
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (confirm("Permanently delete this file?")) void purge(a.id);
                }}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default TrashPanel;
