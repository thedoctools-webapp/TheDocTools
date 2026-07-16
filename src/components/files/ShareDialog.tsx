// Share dialog: creates and manages public share links for a file asset.
import { useState } from "react";
import { Copy, Link2, Trash2, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFileShares } from "@/hooks/useFileSharing";
import { shareUrl } from "@/lib/files";
import type { SharePermission } from "@/lib/files/types";
import { toast } from "sonner";

interface Props {
  assetId: string | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function ShareDialog({ assetId, open, onOpenChange }: Props) {
  const { shares, loading, create, revoke } = useFileShares(assetId);
  const [permission, setPermission] = useState<SharePermission>("viewer");
  const [password, setPassword] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [maxDownloads, setMaxDownloads] = useState("");
  const [busy, setBusy] = useState(false);

  const onCreate = async () => {
    if (!assetId) return;
    setBusy(true);
    try {
      await create({
        permission,
        password: password || null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        maxDownloads: maxDownloads ? Number(maxDownloads) : null,
      });
      setPassword("");
      setExpiresAt("");
      setMaxDownloads("");
      toast.success("Share link created");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async (token: string) => {
    await navigator.clipboard.writeText(shareUrl(token));
    toast.success("Copied to clipboard");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Share file</DialogTitle>
          <DialogDescription>
            Create a public link. Anyone with the link (and password, if set) can download until it expires or is revoked.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Label>Permission</Label>
            <Select value={permission} onValueChange={(v) => setPermission(v as SharePermission)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="viewer">Viewer (download)</SelectItem>
                <SelectItem value="commenter">Commenter</SelectItem>
                <SelectItem value="editor">Editor</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Password (optional)</Label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Leave empty for none" />
          </div>
          <div>
            <Label>Max downloads</Label>
            <Input type="number" min={1} value={maxDownloads} onChange={(e) => setMaxDownloads(e.target.value)} placeholder="Unlimited" />
          </div>
          <div className="col-span-2">
            <Label>Expires at</Label>
            <Input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </div>
        </div>

        <Button onClick={onCreate} disabled={!assetId || busy} className="w-full">
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}
          Create link
        </Button>

        <div className="mt-2">
          <div className="mb-2 text-sm font-medium">Active links</div>
          {loading && <div className="text-sm text-muted-foreground">Loading...</div>}
          {!loading && shares.length === 0 && (
            <div className="text-sm text-muted-foreground">No active links.</div>
          )}
          <ul className="space-y-2">
            {shares.map((s) => (
              <li key={s.id} className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-xs">{shareUrl(s.token)}</div>
                  <div className="text-xs text-muted-foreground">
                    {s.permission} | {s.download_count}{s.max_downloads ? `/${s.max_downloads}` : ""} downloads
                    {s.expires_at ? ` | expires ${new Date(s.expires_at).toLocaleString()}` : ""}
                  </div>
                </div>
                <Button size="icon" variant="ghost" onClick={() => copy(s.token)} aria-label="Copy link">
                  <Copy className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => revoke(s.id)} aria-label="Revoke">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default ShareDialog;
