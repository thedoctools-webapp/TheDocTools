import { useState, type KeyboardEvent } from "react";
import { X, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAssetTags } from "@/hooks/useFileSearch";

interface Props {
  assetId: string;
  className?: string;
}

export function TagEditor({ assetId, className }: Props) {
  const { tags, loading, save } = useAssetTags(assetId);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async () => {
    const v = draft.trim();
    if (!v || tags.includes(v)) { setDraft(""); return; }
    setBusy(true);
    try {
      await save([...tags, v]);
      setDraft("");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (t: string) => {
    setBusy(true);
    try {
      await save(tags.filter((x) => x !== t));
    } finally {
      setBusy(false);
    }
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") { e.preventDefault(); void add(); }
  };

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {loading && tags.length === 0 ? (
          <span className="text-xs text-muted-foreground">Loading tags...</span>
        ) : tags.length === 0 ? (
          <span className="text-xs text-muted-foreground">No tags yet</span>
        ) : (
          tags.map((t) => (
            <Badge key={t} variant="secondary" className="gap-1">
              {t}
              <button
                type="button"
                aria-label={`Remove tag ${t}`}
                onClick={() => void remove(t)}
                disabled={busy}
                className="hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))
        )}
      </div>
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          placeholder="Add tag"
          disabled={busy}
        />
        <Button size="sm" onClick={() => void add()} disabled={busy || !draft.trim()}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
