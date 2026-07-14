// Admin: Tool Platform Console (Wave 4).
// Manage dependencies, feature flags, pricing rules, and API endpoints per tool.
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import SEOHead from "@/components/SEOHead";
import { useAdminTools } from "@/hooks/admin/useToolCatalog";
import {
  useToolDependencies,
  useUpsertToolDependency,
  useDeleteToolDependency,
  useToolFeatureFlags,
  useUpsertToolFeatureFlag,
  useDeleteToolFeatureFlag,
  useToolPricingRules,
  useUpsertToolPricingRule,
  useDeleteToolPricingRule,
  useToolApiEndpoints,
  useUpsertToolApiEndpoint,
  useDeleteToolApiEndpoint,
} from "@/hooks/admin/useToolPlatform";
import { toast } from "sonner";

function DependenciesPanel({ toolId }: { toolId: string }) {
  const { data: deps = [], isLoading } = useToolDependencies(toolId);
  const upsert = useUpsertToolDependency();
  const del = useDeleteToolDependency();
  const [form, setForm] = useState({
    external_name: "",
    kind: "library",
    version_constraint: "",
    is_required: true,
    notes: "",
  });

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <h3 className="text-sm font-semibold">Add dependency</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>External name</Label>
            <Input
              value={form.external_name}
              onChange={(e) => setForm({ ...form, external_name: e.target.value })}
              placeholder="pdf-lib"
            />
          </div>
          <div>
            <Label>Kind</Label>
            <Select
              value={form.kind}
              onValueChange={(v) => setForm({ ...form, kind: v })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["library", "service", "tool", "api", "worker"].map((k) => (
                  <SelectItem key={k} value={k}>{k}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Version constraint</Label>
            <Input
              value={form.version_constraint}
              onChange={(e) => setForm({ ...form, version_constraint: e.target.value })}
              placeholder="^1.17.0"
            />
          </div>
          <div className="flex items-center gap-2 pt-6">
            <Switch
              checked={form.is_required}
              onCheckedChange={(v) => setForm({ ...form, is_required: v })}
            />
            <span className="text-sm">Required</span>
          </div>
          <div className="col-span-2">
            <Label>Notes</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        <Button
          onClick={async () => {
            try {
              await upsert.mutateAsync({ tool_id: toolId, ...form });
              toast.success("Dependency added");
              setForm({ external_name: "", kind: "library", version_constraint: "", is_required: true, notes: "" });
            } catch (e: unknown) {
              toast.error(e instanceof Error ? e.message : "Failed");
            }
          }}
          disabled={upsert.isPending || !form.external_name}
        >
          Add
        </Button>
      </Card>

      <div className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground">Loading|</p>}
        {deps.map((d) => (
          <Card key={d.id} className="p-3 flex items-center justify-between">
            <div>
              <div className="font-medium">
                {d.external_name ?? d.depends_on_tool_id}{" "}
                <Badge variant="outline" className="ml-2">{d.kind}</Badge>
                {d.is_required && <Badge className="ml-2">required</Badge>}
              </div>
              <p className="text-xs text-muted-foreground">
                {d.version_constraint ?? "any version"}{d.notes ? ` | ${d.notes}` : ""}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => del.mutate({ id: d.id, tool_id: toolId })}
            >
              Remove
            </Button>
          </Card>
        ))}
        {!isLoading && deps.length === 0 && (
          <p className="text-sm text-muted-foreground">No dependencies.</p>
        )}
      </div>
    </div>
  );
}

function FeatureFlagsPanel({ toolId }: { toolId: string }) {
  const { data: flags = [], isLoading } = useToolFeatureFlags(toolId);
  const upsert = useUpsertToolFeatureFlag();
  const del = useDeleteToolFeatureFlag();
  const [form, setForm] = useState({
    flag_key: "",
    is_enabled: false,
    rollout_percent: 100,
    scope: "global",
    notes: "",
  });

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <h3 className="text-sm font-semibold">Add feature flag</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Flag key</Label>
            <Input
              value={form.flag_key}
              onChange={(e) => setForm({ ...form, flag_key: e.target.value })}
              placeholder="new-editor-ui"
            />
          </div>
          <div>
            <Label>Scope</Label>
            <Select value={form.scope} onValueChange={(v) => setForm({ ...form, scope: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["global", "tenant", "user", "beta"].map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Rollout %</Label>
            <Input
              type="number"
              min={0}
              max={100}
              value={form.rollout_percent}
              onChange={(e) => setForm({ ...form, rollout_percent: Number(e.target.value) })}
            />
          </div>
          <div className="flex items-center gap-2 pt-6">
            <Switch
              checked={form.is_enabled}
              onCheckedChange={(v) => setForm({ ...form, is_enabled: v })}
            />
            <span className="text-sm">Enabled</span>
          </div>
          <div className="col-span-2">
            <Label>Notes</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        <Button
          onClick={async () => {
            try {
              await upsert.mutateAsync({ tool_id: toolId, ...form });
              toast.success("Flag saved");
              setForm({ flag_key: "", is_enabled: false, rollout_percent: 100, scope: "global", notes: "" });
            } catch (e: unknown) {
              toast.error(e instanceof Error ? e.message : "Failed");
            }
          }}
          disabled={upsert.isPending || !form.flag_key}
        >
          Save
        </Button>
      </Card>

      <div className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground">Loading|</p>}
        {flags.map((f) => (
          <Card key={f.id} className="p-3 flex items-center justify-between">
            <div>
              <div className="font-medium">
                {f.flag_key}
                <Badge variant={f.is_enabled ? "default" : "outline"} className="ml-2">
                  {f.is_enabled ? "on" : "off"}
                </Badge>
                <Badge variant="outline" className="ml-2">{f.scope ?? "global"}</Badge>
                <Badge variant="secondary" className="ml-2">{f.rollout_percent ?? 100}%</Badge>
              </div>
              {f.notes && <p className="text-xs text-muted-foreground">{f.notes}</p>}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  upsert.mutate({
                    id: f.id,
                    tool_id: toolId,
                    flag_key: f.flag_key,
                    is_enabled: !f.is_enabled,
                  })
                }
              >
                Toggle
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => del.mutate({ id: f.id, tool_id: toolId })}
              >
                Remove
              </Button>
            </div>
          </Card>
        ))}
        {!isLoading && flags.length === 0 && (
          <p className="text-sm text-muted-foreground">No feature flags.</p>
        )}
      </div>
    </div>
  );
}

function PricingRulesPanel({ toolId }: { toolId: string }) {
  const { data: rules = [], isLoading } = useToolPricingRules(toolId);
  const upsert = useUpsertToolPricingRule();
  const del = useDeleteToolPricingRule();
  const [form, setForm] = useState({
    rule_type: "quota",
    quota_limit: 100,
    overage_price_cents: 0,
    currency: "USD",
    period: "month",
    is_active: true,
    notes: "",
  });

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <h3 className="text-sm font-semibold">Add pricing rule</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Rule type</Label>
            <Select value={form.rule_type} onValueChange={(v) => setForm({ ...form, rule_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["quota", "overage", "flat", "tiered"].map((r) => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Period</Label>
            <Select value={form.period} onValueChange={(v) => setForm({ ...form, period: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["day", "week", "month", "year"].map((p) => (
                  <SelectItem key={p} value={p}>{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Quota limit</Label>
            <Input
              type="number"
              value={form.quota_limit}
              onChange={(e) => setForm({ ...form, quota_limit: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label>Overage price (cents)</Label>
            <Input
              type="number"
              value={form.overage_price_cents}
              onChange={(e) => setForm({ ...form, overage_price_cents: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label>Currency</Label>
            <Input
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
            />
          </div>
          <div className="flex items-center gap-2 pt-6">
            <Switch
              checked={form.is_active}
              onCheckedChange={(v) => setForm({ ...form, is_active: v })}
            />
            <span className="text-sm">Active</span>
          </div>
          <div className="col-span-2">
            <Label>Notes</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        <Button
          onClick={async () => {
            try {
              await upsert.mutateAsync({ tool_id: toolId, ...form });
              toast.success("Rule saved");
            } catch (e: unknown) {
              toast.error(e instanceof Error ? e.message : "Failed");
            }
          }}
          disabled={upsert.isPending}
        >
          Save
        </Button>
      </Card>

      <div className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground">Loading|</p>}
        {rules.map((r) => (
          <Card key={r.id} className="p-3 flex items-center justify-between">
            <div>
              <div className="font-medium">
                {r.rule_type}
                <Badge className="ml-2">{r.quota_limit ?? 0} / {r.period ?? "month"}</Badge>
                {r.overage_price_cents ? (
                  <Badge variant="secondary" className="ml-2">
                    {(r.overage_price_cents / 100).toFixed(2)} {r.currency} overage
                  </Badge>
                ) : null}
                {!r.is_active && <Badge variant="outline" className="ml-2">inactive</Badge>}
              </div>
              {r.notes && <p className="text-xs text-muted-foreground">{r.notes}</p>}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => del.mutate({ id: r.id, tool_id: toolId })}
            >
              Remove
            </Button>
          </Card>
        ))}
        {!isLoading && rules.length === 0 && (
          <p className="text-sm text-muted-foreground">No pricing rules.</p>
        )}
      </div>
    </div>
  );
}

function ApiEndpointsPanel({ toolId }: { toolId: string }) {
  const { data: endpoints = [], isLoading } = useToolApiEndpoints(toolId);
  const upsert = useUpsertToolApiEndpoint();
  const del = useDeleteToolApiEndpoint();
  const [form, setForm] = useState({
    name: "",
    method: "GET",
    path: "",
    auth_type: "jwt",
    rate_limit_per_min: 60,
    timeout_ms: 15000,
    is_active: true,
    description: "",
  });

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <h3 className="text-sm font-semibold">Add API endpoint</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Name</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Convert PDF"
            />
          </div>
          <div>
            <Label>Method</Label>
            <Select value={form.method} onValueChange={(v) => setForm({ ...form, method: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2">
            <Label>Path</Label>
            <Input
              value={form.path}
              onChange={(e) => setForm({ ...form, path: e.target.value })}
              placeholder="/v1/tools/pdf/convert"
            />
          </div>
          <div>
            <Label>Auth type</Label>
            <Select value={form.auth_type} onValueChange={(v) => setForm({ ...form, auth_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["none", "jwt", "api_key", "oauth2", "scim"].map((a) => (
                  <SelectItem key={a} value={a}>{a}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Rate limit / min</Label>
            <Input
              type="number"
              value={form.rate_limit_per_min}
              onChange={(e) => setForm({ ...form, rate_limit_per_min: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label>Timeout (ms)</Label>
            <Input
              type="number"
              value={form.timeout_ms}
              onChange={(e) => setForm({ ...form, timeout_ms: Number(e.target.value) })}
            />
          </div>
          <div className="flex items-center gap-2 pt-6">
            <Switch
              checked={form.is_active}
              onCheckedChange={(v) => setForm({ ...form, is_active: v })}
            />
            <span className="text-sm">Active</span>
          </div>
          <div className="col-span-2">
            <Label>Description</Label>
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </div>
        <Button
          onClick={async () => {
            try {
              await upsert.mutateAsync({ tool_id: toolId, ...form });
              toast.success("Endpoint saved");
              setForm({ name: "", method: "GET", path: "", auth_type: "jwt", rate_limit_per_min: 60, timeout_ms: 15000, is_active: true, description: "" });
            } catch (e: unknown) {
              toast.error(e instanceof Error ? e.message : "Failed");
            }
          }}
          disabled={upsert.isPending || !form.name || !form.path}
        >
          Save
        </Button>
      </Card>

      <div className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground">Loading|</p>}
        {endpoints.map((e) => (
          <Card key={e.id} className="p-3 flex items-center justify-between">
            <div>
              <div className="font-medium">
                <Badge className="mr-2">{e.method}</Badge>
                <code className="text-xs">{e.path}</code>
                {!e.is_active && <Badge variant="outline" className="ml-2">inactive</Badge>}
              </div>
              <p className="text-xs text-muted-foreground">
                {e.name} | auth: {e.auth_type ?? "none"} | {e.rate_limit_per_min ?? "|"} rpm
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => del.mutate({ id: e.id, tool_id: toolId })}
            >
              Remove
            </Button>
          </Card>
        ))}
        {!isLoading && endpoints.length === 0 && (
          <p className="text-sm text-muted-foreground">No API endpoints.</p>
        )}
      </div>
    </div>
  );
}

export default function AdminToolPlatform() {
  const { data: tools = [], isLoading } = useAdminTools();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [q, setQ] = useState("");

  const filtered = useMemo(
    () =>
      tools.filter((t) =>
        q ? t.title.toLowerCase().includes(q.toLowerCase()) : true,
      ),
    [tools, q],
  );

  const selected = tools.find((t) => t.id === selectedId);

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <SEOHead
        title="Tool Platform | Admin"
        description="Manage tool dependencies, feature flags, pricing rules, and API endpoints."
      />
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Tool Platform</h1>
        <p className="text-sm text-muted-foreground">
          Dependencies, flags, pricing, and API endpoints per tool.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-6">
        <Card className="p-3 space-y-3 h-fit">
          <Input
            placeholder="Search tools|"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div className="space-y-1 max-h-[70vh] overflow-y-auto">
            {isLoading && <p className="text-sm text-muted-foreground">Loading|</p>}
            {filtered.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`w-full text-left p-2 rounded text-sm hover:bg-muted ${
                  selectedId === t.id ? "bg-muted" : ""
                }`}
              >
                <div className="font-medium truncate">{t.title}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {t.slug} | {t.lifecycle_state}
                </div>
              </button>
            ))}
            {!isLoading && filtered.length === 0 && (
              <p className="text-sm text-muted-foreground p-2">No tools.</p>
            )}
          </div>
        </Card>

        <div>
          {!selected ? (
            <Card className="p-8 text-center text-muted-foreground">
              Select a tool to manage its platform configuration.
            </Card>
          ) : (
            <div className="space-y-4">
              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">{selected.title}</h2>
                    <p className="text-xs text-muted-foreground">{selected.slug}</p>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="outline">{selected.lifecycle_state}</Badge>
                    <Badge variant="outline">{selected.visibility}</Badge>
                  </div>
                </div>
              </Card>

              <Tabs defaultValue="dependencies">
                <TabsList>
                  <TabsTrigger value="dependencies">Dependencies</TabsTrigger>
                  <TabsTrigger value="flags">Feature Flags</TabsTrigger>
                  <TabsTrigger value="pricing">Pricing</TabsTrigger>
                  <TabsTrigger value="endpoints">API Endpoints</TabsTrigger>
                </TabsList>
                <TabsContent value="dependencies" className="mt-4">
                  <DependenciesPanel toolId={selected.id} />
                </TabsContent>
                <TabsContent value="flags" className="mt-4">
                  <FeatureFlagsPanel toolId={selected.id} />
                </TabsContent>
                <TabsContent value="pricing" className="mt-4">
                  <PricingRulesPanel toolId={selected.id} />
                </TabsContent>
                <TabsContent value="endpoints" className="mt-4">
                  <ApiEndpointsPanel toolId={selected.id} />
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
