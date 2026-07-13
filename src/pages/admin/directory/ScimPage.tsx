import { useParams } from "react-router-dom";
import { useMemo, useState } from "react";
import { Plus, Trash2, Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useScimTokens, useCreateScimToken, useRevokeScimToken } from "@/hooks/admin/useScimTokens";
import { toast } from "@/hooks/use-toast";

const SCOPES = ["users:read", "users:write", "groups:read", "groups:write"] as const;

export default function ScimPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { data: tokens, isLoading } = useScimTokens(orgId);
  const create = useCreateScimToken(orgId);
  const revoke = useRevokeScimToken(orgId);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>([...SCOPES]);
  const [issued, setIssued] = useState<{ token: string; name: string } | null>(null);

  const scimUrl = useMemo(() => {
    const project = import.meta.env.VITE_SUPABASE_PROJECT_ID || "";
    return `https://${project}.functions.supabase.co/scim-v2`;
  }, []);

  const submit = async () => {
    if (!name.trim()) return;
    try {
      const res = await create.mutateAsync({ name: name.trim(), scopes });
      setIssued({ token: res.token, name: res.name });
      setName("");
    } catch (err) {
      toast({ title: "Failed to create token", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  const toggleScope = (s: string) => setScopes((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">SCIM 2.0 Provisioning</h2>
          <p className="text-sm text-muted-foreground">
            Issue bearer tokens for your identity provider to automate user and group lifecycle.
          </p>
        </div>
        <Dialog
          open={open}
          onOpenChange={(v) => {
            setOpen(v);
            if (!v) {
              setIssued(null);
              setName("");
              setScopes([...SCOPES]);
            }
          }}
        >
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> New token
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{issued ? "Copy your token" : "Create SCIM token"}</DialogTitle>
            </DialogHeader>
            {!issued ? (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="tokenName">Name</Label>
                  <Input id="tokenName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Okta production" />
                </div>
                <div className="space-y-2">
                  <Label>Scopes</Label>
                  {SCOPES.map((s) => (
                    <label key={s} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={scopes.includes(s)} onCheckedChange={() => toggleScope(s)} />
                      <code className="rounded bg-muted px-1 py-0.5 text-xs">{s}</code>
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  This token is shown only once. Store it in your IdP now.
                </p>
                <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 p-2">
                  <code className="flex-1 truncate font-mono text-xs">{issued.token}</code>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard.writeText(issued.token);
                      toast({ title: "Token copied" });
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <div>
                  <Label className="text-xs">SCIM endpoint</Label>
                  <code className="mt-1 block truncate rounded bg-muted px-2 py-1 text-xs">{scimUrl}</code>
                </div>
              </div>
            )}
            <DialogFooter>
              {!issued ? (
                <>
                  <Button variant="ghost" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={submit} disabled={!name.trim() || scopes.length === 0 || create.isPending}>
                    Create
                  </Button>
                </>
              ) : (
                <Button onClick={() => setOpen(false)}>Done</Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-md border border-border bg-muted/20 p-4 text-sm">
        <div className="mb-1 flex items-center gap-2 font-medium">
          <KeyRound className="h-4 w-4" /> SCIM base URL
        </div>
        <code className="block truncate rounded bg-background px-2 py-1 text-xs">{scimUrl}</code>
      </div>

      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Prefix</TableHead>
              <TableHead>Scopes</TableHead>
              <TableHead>Last used</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[80px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  Loading...
                </TableCell>
              </TableRow>
            )}
            {!isLoading && (!tokens || tokens.length === 0) && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  No tokens yet.
                </TableCell>
              </TableRow>
            )}
            {tokens?.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-medium">{t.name}</TableCell>
                <TableCell className="font-mono text-xs">{t.token_prefix}...</TableCell>
                <TableCell className="text-xs">{t.scopes.join(", ")}</TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  {t.last_used_at ? new Date(t.last_used_at).toLocaleString() : "Never"}
                </TableCell>
                <TableCell>
                  {t.revoked_at ? <Badge variant="destructive">Revoked</Badge> : <Badge>Active</Badge>}
                </TableCell>
                <TableCell>
                  {!t.revoked_at && (
                    <Button size="sm" variant="ghost" title="Revoke" onClick={() => revoke.mutate(t.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
