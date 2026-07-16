// Version history UI for a file asset: list versions, upload new version, rollback.
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useFileVersions } from "@/hooks/useFileVersions";
import { toast } from "@/hooks/use-toast";
import { Loader2, RotateCcw, Upload } from "lucide-react";

interface Props {
  fileId: string;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function VersionHistory({ fileId }: Props) {
  const { versions, loading, error, busyId, restore, uploadVersion } = useFileVersions(fileId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [comment, setComment] = useState("");

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadVersion(file, comment.trim() || undefined);
      toast({ title: "New version uploaded" });
      setComment("");
      e.target.value = "";
    } catch (err) {
      toast({ title: "Upload failed", description: (err as Error).message, variant: "destructive" });
    }
  };

  const handleRestore = async (versionId: string) => {
    try {
      await restore(versionId);
      toast({ title: "Version restored" });
    } catch (err) {
      toast({ title: "Restore failed", description: (err as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          placeholder="Optional comment for new version"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="flex-1"
        />
        <Button onClick={handleUploadClick} disabled={busyId === "upload"}>
          {busyId === "upload" ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Upload className="mr-2 h-4 w-4" />
          )}
          Upload new version
        </Button>
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} />
      </div>

      {error && <div className="text-sm text-destructive">{error}</div>}
      {loading && <div className="text-sm text-muted-foreground">Loading versions...</div>}
      {!loading && versions.length === 0 && (
        <div className="text-sm text-muted-foreground">No versions yet.</div>
      )}

      <ul className="space-y-2">
        {versions.map((v) => (
          <li
            key={v.id}
            className="flex flex-col gap-2 rounded-md border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">v{v.version_no}</span>
                {v.is_current && <Badge variant="secondary">Current</Badge>}
                <span className="text-xs text-muted-foreground">{formatBytes(Number(v.size_bytes))}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                {new Date(v.created_at).toLocaleString()}
                {v.comment ? ` | ${v.comment}` : ""}
              </div>
            </div>
            {!v.is_current && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRestore(v.id)}
                disabled={busyId === v.id}
              >
                {busyId === v.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="mr-2 h-4 w-4" />
                )}
                Restore
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
