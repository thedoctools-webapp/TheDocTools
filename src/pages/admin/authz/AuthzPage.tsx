// Wave 3 | Enterprise Authorization admin dashboard
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Helmet } from "react-helmet-async";
import { ShieldCheck, ShieldAlert, Loader2 } from "lucide-react";
import {
  useAuthzPermissions,
  useAuthzRoles,
  useAuthzRolePermissions,
  useAuthzBindings,
  useAssignRole,
  useRevokeRole,
  useAuthzSimulate,
  useAuthzMetricsSummary,
  useAuthzTopDenies,
  useAuthzTopActors,
  useAuthzDailyTimeseries,
  useAuthzActiveBreakGlass,
  useAuthzPolicies,
  useUpsertPolicy,
  useTogglePolicy,
  useDeletePolicy,
  useBreakGlassRequests,
  useRequestBreakGlass,
  useApproveBreakGlass,
  useDenyBreakGlass,
  useRevokeBreakGlass,
  type AuthzPolicyRow,
} from "@/hooks/admin/useAuthz";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";

function PermissionsPanel() {
  const { data, isLoading } = useAuthzPermissions();
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const s = q.toLowerCase().trim();
    return (data ?? []).filter((p) =>
      !s || p.key.toLowerCase().includes(s) || (p.resource ?? "").toLowerCase().includes(s) || (p.action ?? "").toLowerCase().includes(s),
    );
  }, [data, q]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Permission catalog</CardTitle>
        <CardDescription>Canonical resource | action pairs enforced across the platform.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input placeholder="Filter by key, resource, or action" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Slug</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Risk</TableHead>
                <TableHead>Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow><TableCell colSpan={5}><Loader2 className="h-4 w-4 animate-spin" /></TableCell></TableRow>
              )}
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs">{p.key}</TableCell>
                  <TableCell>{p.resource}</TableCell>
                  <TableCell>{p.action}</TableCell>
                  <TableCell>
                    {p.is_dangerous
                      ? <Badge variant="destructive"><ShieldAlert className="h-3 w-3 mr-1" />sensitive</Badge>
                      : <Badge variant="secondary"><ShieldCheck className="h-3 w-3 mr-1" />standard</Badge>}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{p.description}</TableCell>
                </TableRow>
              ))}
              {!isLoading && filtered.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-muted-foreground text-sm">No matching permissions.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function RolesPanel() {
  const { data: roles, isLoading } = useAuthzRoles();
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const { data: rolePerms } = useAuthzRolePermissions(selectedRole);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Roles</CardTitle>
          <CardDescription>System and organization roles.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          {(roles ?? []).map((r) => (
            <button
              key={r.id}
              onClick={() => setSelectedRole(r.id)}
              className={`w-full text-left rounded-md border p-3 hover:bg-muted/40 transition ${selectedRole === r.id ? "bg-muted border-primary" : ""}`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{r.name}</div>
                  <div className="text-xs text-muted-foreground font-mono">{r.key}</div>
                </div>
                <div className="flex gap-1">
                  {r.is_system && <Badge variant="outline">system</Badge>}
                  <Badge variant="secondary">{r.scope_type}</Badge>
                </div>
              </div>
              {r.description && <div className="text-sm text-muted-foreground mt-1">{r.description}</div>}
            </button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Permissions in role</CardTitle>
          <CardDescription>{selectedRole ? "Assigned permissions." : "Select a role to view its permissions."}</CardDescription>
        </CardHeader>
        <CardContent>
          {!selectedRole && <p className="text-sm text-muted-foreground">No role selected.</p>}
          {selectedRole && (
            <div className="space-y-1 max-h-[520px] overflow-auto">
              {(rolePerms ?? []).map((rp: any) => (
                <div key={rp.permission_id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
                  <span className="font-mono text-xs">{rp.authz_permissions?.key}</span>
                  {rp.condition && Object.keys(rp.condition).length > 0 && (
                    <Badge variant="outline">conditional</Badge>
                  )}
                </div>
              ))}
              {(rolePerms ?? []).length === 0 && <p className="text-sm text-muted-foreground">No permissions attached.</p>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function BindingsPanel() {
  const { data: roles } = useAuthzRoles();
  const { data: bindings, isLoading } = useAuthzBindings(null);
  const assign = useAssignRole();
  const revoke = useRevokeRole();

  const [principal, setPrincipal] = useState("");
  const [roleId, setRoleId] = useState<string>("");
  const [orgId, setOrgId] = useState("");
  const [scopeType, setScopeType] = useState<"global" | "org" | "workspace" | "team" | "resource">("global");
  const [justification, setJustification] = useState("");

  const submit = async () => {
    if (!principal || !roleId) { toast({ title: "Principal and role required" }); return; }
    try {
      await assign.mutateAsync({
        principal,
        roleId,
        orgId: orgId || undefined,
        scopeType,
        justification: justification || undefined,
      });
      toast({ title: "Role assigned" });
      setPrincipal(""); setJustification("");
    } catch (e: any) {
      toast({ title: "Assign failed", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
      <Card>
        <CardHeader><CardTitle>Assign role</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label>Principal (user id)</Label>
            <Input value={principal} onChange={(e) => setPrincipal(e.target.value)} placeholder="uuid" />
          </div>
          <div className="space-y-1">
            <Label>Role</Label>
            <Select value={roleId} onValueChange={setRoleId}>
              <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
              <SelectContent>
                {(roles ?? []).map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Scope</Label>
            <Select value={scopeType} onValueChange={(v) => setScopeType(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="global">global</SelectItem>
                <SelectItem value="org">org</SelectItem>
                <SelectItem value="workspace">workspace</SelectItem>
                <SelectItem value="team">team</SelectItem>
                <SelectItem value="resource">resource</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Org id (optional)</Label>
            <Input value={orgId} onChange={(e) => setOrgId(e.target.value)} placeholder="uuid" />
          </div>
          <div className="space-y-1">
            <Label>Justification</Label>
            <Input value={justification} onChange={(e) => setJustification(e.target.value)} placeholder="Reason for audit trail" />
          </div>
          <Button onClick={submit} disabled={assign.isPending} className="w-full">
            {assign.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Assign role"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent bindings</CardTitle>
          <CardDescription>Most recent 200 role assignments across all scopes.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Principal</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && <TableRow><TableCell colSpan={6}><Loader2 className="h-4 w-4 animate-spin" /></TableCell></TableRow>}
                {(bindings ?? []).map((b: any) => {
                  const active = !b.revoked_at && (!b.valid_until || new Date(b.valid_until) > new Date());
                  return (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs">{(b.principal_id ?? "").slice(0, 8)}…</TableCell>
                    <TableCell>{b.authz_roles?.name ?? b.role_id}</TableCell>
                    <TableCell>{b.scope_type}{b.scope_id ? ` : ${String(b.scope_id).slice(0, 8)}…` : ""}</TableCell>
                    <TableCell>{active ? <Badge>active</Badge> : <Badge variant="secondary">revoked</Badge>}</TableCell>
                    <TableCell className="text-xs">{b.valid_until ?? "-"}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={revoke.isPending || !active}
                        onClick={async () => {
                          try {
                            await revoke.mutateAsync(b.id);
                            toast({ title: "Binding revoked" });
                          } catch (e: any) {
                            toast({ title: "Revoke failed", description: e.message, variant: "destructive" });
                          }
                        }}
                      >Revoke</Button>
                    </TableCell>
                  </TableRow>
                  );
                })}
                {!isLoading && (bindings ?? []).length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-muted-foreground text-sm">No bindings.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SimulatorPanel() {
  const { data: perms } = useAuthzPermissions();
  const simulate = useAuthzSimulate();
  const [permission, setPermission] = useState("");
  const [orgId, setOrgId] = useState("");
  const [resourceJson, setResourceJson] = useState("{}");
  const [result, setResult] = useState<null | { allow: boolean; reason: string; cached: boolean }>(null);

  const run = async () => {
    let resource: Record<string, unknown> = {};
    try { resource = JSON.parse(resourceJson || "{}"); } catch { toast({ title: "Invalid JSON in resource", variant: "destructive" }); return; }
    try {
      const d = await simulate.mutateAsync({ permission, resource, orgId: orgId || undefined });
      setResult(d);
    } catch (e: any) {
      toast({ title: "Simulation failed", description: e.message, variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Access simulator</CardTitle>
        <CardDescription>Check whether the currently signed-in user would be permitted a given action.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label>Permission</Label>
            <Select value={permission} onValueChange={setPermission}>
              <SelectTrigger><SelectValue placeholder="Select permission" /></SelectTrigger>
              <SelectContent>
                {(perms ?? []).map((p) => (
                  <SelectItem key={p.id} value={p.key}>{p.key}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Org id (optional)</Label>
            <Input value={orgId} onChange={(e) => setOrgId(e.target.value)} placeholder="uuid" />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Resource attributes (JSON)</Label>
          <Input value={resourceJson} onChange={(e) => setResourceJson(e.target.value)} placeholder='{"id":"...","owner_id":"..."}' />
        </div>
        <Button onClick={run} disabled={simulate.isPending || !permission}>
          {simulate.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simulate"}
        </Button>
        {result && (
          <div className={`rounded-md border p-4 ${result.allow ? "border-green-500/40 bg-green-500/5" : "border-destructive/40 bg-destructive/5"}`}>
            <div className="flex items-center gap-2">
              {result.allow
                ? <Badge className="bg-green-600">PERMIT</Badge>
                : <Badge variant="destructive">DENY</Badge>}
              {result.cached && <Badge variant="outline">cached</Badge>}
            </div>
            <div className="mt-2 text-sm">Reason: <span className="font-mono">{result.reason}</span></div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MetricsPanel() {
  const summary = useAuthzMetricsSummary();
  const topDenies = useAuthzTopDenies(10);
  const topActors = useAuthzTopActors(10);
  const timeseries = useAuthzDailyTimeseries(14);
  const bg = useAuthzActiveBreakGlass();

  const s = summary.data;
  const maxDay = Math.max(1, ...((timeseries.data ?? []).map((d) => d.permits + d.denies)));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-4">
        {[
          { label: "Decisions (24h)", value: s?.window_24h?.total ?? 0 },
          { label: "Deny rate (24h)", value: s ? `${Math.round(((s.window_24h.deny || 0) / Math.max(1, s.window_24h.total)) * 100)}%` : "0%" },
          { label: "Avg latency (24h)", value: `${s?.window_24h?.avg_latency_ms ?? 0}ms` },
          { label: "Cache entries", value: s?.cache_entries ?? 0 },
          { label: "Active bindings", value: s?.active_bindings ?? 0 },
          { label: "Break-glass active", value: s?.active_break_glass ?? 0 },
          { label: "Policies enabled", value: s?.policies_enabled ?? 0 },
          { label: "Decisions (7d)", value: s?.window_7d?.total ?? 0 },
        ].map((k) => (
          <Card key={k.label}>
            <CardHeader className="pb-2"><CardDescription>{k.label}</CardDescription></CardHeader>
            <CardContent><div className="text-2xl font-semibold">{k.value}</div></CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily decisions (14 days)</CardTitle>
          <CardDescription>Permit (green) vs deny (red) volume per day.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-1 h-40">
            {(timeseries.data ?? []).map((d) => {
              const permitH = Math.round((d.permits / maxDay) * 100);
              const denyH = Math.round((d.denies / maxDay) * 100);
              return (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-0.5" title={`${d.day}: ${d.permits} permit / ${d.denies} deny`}>
                  <div className="w-full bg-red-500/70" style={{ height: `${denyH}%` }} />
                  <div className="w-full bg-green-500/70" style={{ height: `${permitH}%` }} />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Top denied permissions (7d)</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Permission</TableHead><TableHead>Denies</TableHead><TableHead>Last seen</TableHead></TableRow></TableHeader>
              <TableBody>
                {(topDenies.data ?? []).map((r) => (
                  <TableRow key={r.permission}>
                    <TableCell className="font-mono text-xs">{r.permission}</TableCell>
                    <TableCell>{r.deny_count}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(r.last_seen).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
                {!topDenies.isLoading && (topDenies.data ?? []).length === 0 && (
                  <TableRow><TableCell colSpan={3} className="text-muted-foreground">No denies in the last 7 days.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Top actors (7d)</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Actor</TableHead><TableHead>Decisions</TableHead><TableHead>Denies</TableHead></TableRow></TableHeader>
              <TableBody>
                {(topActors.data ?? []).map((r) => (
                  <TableRow key={r.actor_id}>
                    <TableCell className="font-mono text-xs">{r.actor_id.slice(0, 8)}…</TableCell>
                    <TableCell>{r.decisions}</TableCell>
                    <TableCell>{r.denies}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldAlert className="h-4 w-4" /> Active break-glass grants</CardTitle>
          <CardDescription>Elevated access currently in effect. Should always be short-lived and justified.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>User</TableHead><TableHead>Scope</TableHead><TableHead>Reason</TableHead><TableHead>Expires</TableHead></TableRow></TableHeader>
            <TableBody>
              {(bg.data ?? []).map((g) => (
                <TableRow key={g.id}>
                  <TableCell className="font-mono text-xs">{g.user_id.slice(0, 8)}…</TableCell>
                  <TableCell className="text-xs">{g.scope_type ?? "global"}</TableCell>
                  <TableCell className="text-xs">{g.reason ?? "-"}</TableCell>
                  <TableCell className="text-xs">{g.expires_at ? new Date(g.expires_at).toLocaleString() : "never"}</TableCell>
                </TableRow>
              ))}
              {!bg.isLoading && (bg.data ?? []).length === 0 && (
                <TableRow><TableCell colSpan={4} className="text-muted-foreground">No active break-glass grants.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AuthzPage() {
  return (
    <div className="container mx-auto py-8 space-y-6">
      <Helmet>
        <title>Authorization | Admin</title>
        <meta name="description" content="Manage roles, permissions, bindings, and access simulations for the enterprise authorization platform." />
      </Helmet>
      <div>
        <h1 className="text-2xl font-semibold">Authorization</h1>
        <p className="text-muted-foreground text-sm">RBAC + ABAC policies, role bindings, and access simulation.</p>
      </div>
      <Tabs defaultValue="metrics">
        <TabsList>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="permissions">Permissions</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
          <TabsTrigger value="bindings">Bindings</TabsTrigger>
          <TabsTrigger value="simulator">Simulator</TabsTrigger>
        </TabsList>
        <TabsContent value="metrics" className="mt-4"><MetricsPanel /></TabsContent>
        <TabsContent value="permissions" className="mt-4"><PermissionsPanel /></TabsContent>
        <TabsContent value="roles" className="mt-4"><RolesPanel /></TabsContent>
        <TabsContent value="bindings" className="mt-4"><BindingsPanel /></TabsContent>
        <TabsContent value="simulator" className="mt-4"><SimulatorPanel /></TabsContent>
      </Tabs>
    </div>
  );
}

