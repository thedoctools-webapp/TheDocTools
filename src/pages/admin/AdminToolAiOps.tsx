// Admin: Wave 5 console for AI configuration + health/metrics dashboards.
import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAdminTools } from "@/hooks/admin/useToolCatalog";
import {
  useToolAiConfigs,
  useUpsertToolAiConfig,
  useDeleteToolAiConfig,
  useToolHealth,
  useToolMetricsDaily,
  type ToolAiConfig,
} from "@/hooks/admin/useToolAiConfig";
import SEOHead from "@/components/SEOHead";
import { Activity, Cpu, Trash2, RefreshCw, AlertCircle } from "lucide-react";

export default function AdminToolAiOps() {
  const [q, setQ] = useState("");
  const { data: tools, isLoading: toolsLoading } = useAdminTools({ q: q || undefined });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = tools?.find((t) => t.id === selectedId) ?? null;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <SEOHead
        title="Tool AI Ops | Admin | DocTools"
        description="Configure AI providers, prompts, safety, and monitor tool health and execution metrics."
      />
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Tool AI Ops</h1>
        <p className="text-sm text-muted-foreground">
          Manage per-tool AI configuration, health checks, and execution metrics.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tools</CardTitle>
            <Input
              placeholder="Search tools..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="mt-2"
            />
          </CardHeader>
          <CardContent className="p-2 max-h-[600px] overflow-y-auto space-y-1">
            {toolsLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              tools?.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                    selectedId === t.id
                      ? "bg-primary/10 text-primary"
                      : "hover:bg-muted"
                  }`}
                >
                  <div className="font-medium truncate">{t.title}</div>
                  <div className="text-xs text-muted-foreground flex gap-2">
                    <span>{t.lifecycle_state}</span>
                    <span>·</span>
                    <span>{t.visibility}</span>
                  </div>
                </button>
              ))
            )}
            {tools && tools.length === 0 && (
              <p className="text-xs text-muted-foreground p-3">No tools match.</p>
            )}
          </CardContent>
        </Card>

        <div>
          {!selected ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                Select a tool to configure AI or view health and metrics.
              </CardContent>
            </Card>
          ) : (
            <Tabs defaultValue="ai" className="space-y-4">
              <TabsList>
                <TabsTrigger value="ai">
                  <Cpu className="h-4 w-4 mr-2" /> AI Config
                </TabsTrigger>
                <TabsTrigger value="health">
                  <Activity className="h-4 w-4 mr-2" /> Health
                </TabsTrigger>
                <TabsTrigger value="metrics">
                  <RefreshCw className="h-4 w-4 mr-2" /> Metrics
                </TabsTrigger>
              </TabsList>
              <TabsContent value="ai">
                <AiConfigPanel toolId={selected.id} toolTitle={selected.title} />
              </TabsContent>
              <TabsContent value="health">
                <HealthPanel toolId={selected.id} />
              </TabsContent>
              <TabsContent value="metrics">
                <MetricsPanel toolId={selected.id} />
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------ AI Config ------------ */
function AiConfigPanel({ toolId, toolTitle }: { toolId: string; toolTitle: string }) {
  const { data, isLoading } = useToolAiConfigs(toolId);
  const upsert = useUpsertToolAiConfig();
  const del = useDeleteToolAiConfig();
  const [draft, setDraft] = useState<Partial<ToolAiConfig>>({
    provider: "lovable-ai",
    credits_per_run: 1,
    moderation_enabled: true,
    is_active: true,
    temperature: 0.7,
    max_tokens: 1024,
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">New AI Configuration</CardTitle>
          <CardDescription>
            {toolTitle} | provider, model, prompt, safety, and pricing.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label>Provider</Label>
            <Input
              value={draft.provider ?? ""}
              onChange={(e) => setDraft({ ...draft, provider: e.target.value })}
              placeholder="lovable-ai"
            />
          </div>
          <div className="space-y-1">
            <Label>Model ID</Label>
            <Input
              value={draft.model_id ?? ""}
              onChange={(e) => setDraft({ ...draft, model_id: e.target.value || null })}
              placeholder="uuid of ai_models row (optional)"
            />
          </div>
          <div className="space-y-1">
            <Label>Prompt ID</Label>
            <Input
              value={draft.prompt_id ?? ""}
              onChange={(e) => setDraft({ ...draft, prompt_id: e.target.value || null })}
              placeholder="uuid of ai_prompts row (optional)"
            />
          </div>
          <div className="space-y-1">
            <Label>Prompt Version ID</Label>
            <Input
              value={draft.prompt_version_id ?? ""}
              onChange={(e) => setDraft({ ...draft, prompt_version_id: e.target.value || null })}
              placeholder="uuid (optional)"
            />
          </div>
          <div className="space-y-1">
            <Label>Temperature</Label>
            <Input
              type="number"
              step="0.1"
              min="0"
              max="2"
              value={draft.temperature ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, temperature: e.target.value ? Number(e.target.value) : null })
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Max Tokens</Label>
            <Input
              type="number"
              min="1"
              value={draft.max_tokens ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, max_tokens: e.target.value ? Number(e.target.value) : null })
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Credits per Run</Label>
            <Input
              type="number"
              min="0"
              value={draft.credits_per_run ?? 1}
              onChange={(e) => setDraft({ ...draft, credits_per_run: Number(e.target.value) })}
            />
          </div>
          <div className="flex items-center gap-4 pt-6">
            <div className="flex items-center gap-2">
              <Switch
                checked={!!draft.moderation_enabled}
                onCheckedChange={(v) => setDraft({ ...draft, moderation_enabled: v })}
              />
              <Label>Moderation</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={!!draft.is_active}
                onCheckedChange={(v) => setDraft({ ...draft, is_active: v })}
              />
              <Label>Active</Label>
            </div>
          </div>
        </CardContent>
        <CardContent className="pt-0">
          <Button
            onClick={() =>
              upsert.mutate(
                { ...draft, tool_id: toolId } as Partial<ToolAiConfig> & { tool_id: string },
                {
                  onSuccess: () =>
                    setDraft({
                      provider: "lovable-ai",
                      credits_per_run: 1,
                      moderation_enabled: true,
                      is_active: true,
                      temperature: 0.7,
                      max_tokens: 1024,
                    }),
                },
              )
            }
            disabled={upsert.isPending}
          >
            {upsert.isPending ? "Saving..." : "Save Configuration"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Existing Configurations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && <Skeleton className="h-20 w-full" />}
          {data?.length === 0 && (
            <p className="text-sm text-muted-foreground">No AI configurations yet.</p>
          )}
          {data?.map((c) => (
            <div
              key={c.id}
              className="flex items-start justify-between gap-4 rounded-md border p-3"
            >
              <div className="space-y-1 text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant={c.is_active ? "default" : "secondary"}>
                    {c.is_active ? "Active" : "Inactive"}
                  </Badge>
                  <span className="font-medium">{c.provider}</span>
                  {c.model_id && (
                    <code className="text-xs text-muted-foreground">{c.model_id.slice(0, 8)}</code>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  temp {c.temperature ?? "-"} · max {c.max_tokens ?? "-"} · {c.credits_per_run} credits
                  · moderation {c.moderation_enabled ? "on" : "off"}
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => del.mutate({ id: c.id, tool_id: toolId })}
                disabled={del.isPending}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------ Health ------------ */
function HealthPanel({ toolId }: { toolId: string }) {
  const { data, isLoading, refetch, isRefetching } = useToolHealth(toolId);
  const latest = data?.[0];
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">Tool Health</CardTitle>
          <CardDescription>Live status from tool-health-runner.</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isRefetching}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isRefetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : !latest ? (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>No health data yet. Run the health check job.</AlertDescription>
          </Alert>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Kpi label="Status" value={latest.status} tone={latest.status === "healthy" ? "ok" : "warn"} />
            <Kpi label="Latency" value={latest.latency_ms != null ? `${latest.latency_ms} ms` : "-"} />
            <Kpi label="Error Rate" value={`${(latest.error_rate * 100).toFixed(1)}%`} />
            <Kpi label="Failures" value={String(latest.consecutive_failures)} />
          </div>
        )}
        {latest?.last_checked_at && (
          <p className="text-xs text-muted-foreground">
            Last checked {new Date(latest.last_checked_at).toLocaleString()}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------ Metrics ------------ */
function MetricsPanel({ toolId }: { toolId: string }) {
  const { data, isLoading } = useToolMetricsDaily(toolId, 30);

  const totals = useMemo(() => {
    if (!data) return null;
    return data.reduce(
      (acc, r) => {
        acc.executions += r.executions;
        acc.successes += r.successes;
        acc.failures += r.failures;
        acc.credits += r.credits_consumed;
        acc.revenue += r.revenue_cents;
        acc.users = Math.max(acc.users, r.unique_users);
        return acc;
      },
      { executions: 0, successes: 0, failures: 0, credits: 0, revenue: 0, users: 0 },
    );
  }, [data]);

  const successRate = totals && totals.executions > 0
    ? ((totals.successes / totals.executions) * 100).toFixed(1)
    : "-";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Last 30 Days</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : !totals || totals.executions === 0 ? (
            <p className="text-sm text-muted-foreground">No execution data yet.</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Kpi label="Executions" value={totals.executions.toLocaleString()} />
              <Kpi label="Success Rate" value={`${successRate}%`} />
              <Kpi label="Failures" value={totals.failures.toLocaleString()} />
              <Kpi label="Peak Users" value={totals.users.toLocaleString()} />
              <Kpi label="Credits Used" value={totals.credits.toLocaleString()} />
              <Kpi label="Revenue" value={`$${(totals.revenue / 100).toFixed(2)}`} />
            </div>
          )}
        </CardContent>
      </Card>

      {data && data.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b text-xs text-muted-foreground">
                    <th className="p-2">Day</th>
                    <th className="p-2">Exec</th>
                    <th className="p-2">Success</th>
                    <th className="p-2">Fail</th>
                    <th className="p-2">Users</th>
                    <th className="p-2">p50</th>
                    <th className="p-2">p95</th>
                    <th className="p-2">Credits</th>
                  </tr>
                </thead>
                <tbody>
                  {data.slice().reverse().map((r) => (
                    <tr key={r.id} className="border-b">
                      <td className="p-2 font-mono text-xs">{r.day}</td>
                      <td className="p-2">{r.executions}</td>
                      <td className="p-2 text-green-600">{r.successes}</td>
                      <td className="p-2 text-red-600">{r.failures}</td>
                      <td className="p-2">{r.unique_users}</td>
                      <td className="p-2">{r.p50_latency_ms ?? "-"}</td>
                      <td className="p-2">{r.p95_latency_ms ?? "-"}</td>
                      <td className="p-2">{r.credits_consumed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "ok" | "warn" }) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        className={`text-lg font-semibold ${
          tone === "ok" ? "text-green-600" : tone === "warn" ? "text-amber-600" : ""
        }`}
      >
        {value}
      </div>
    </div>
  );
}
