import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollText } from "lucide-react";

const SCOPES = [
  { value: "all", label: "All moderation", prefix: ["forum_report.", "forum_thread.", "forum_post."] },
  { value: "reports", label: "Reports", prefix: ["forum_report."] },
  { value: "threads", label: "Threads", prefix: ["forum_thread."] },
  { value: "posts", label: "Posts", prefix: ["forum_post."] },
] as const;

type Scope = (typeof SCOPES)[number]["value"];

export default function ModerationAuditLog() {
  const [scope, setScope] = useState<Scope>("all");
  const [search, setSearch] = useState("");

  const prefixes = SCOPES.find((s) => s.value === scope)!.prefix;

  const { data, isLoading } = useQuery({
    queryKey: ["moderation-audit", scope],
    queryFn: async () => {
      const orFilter = prefixes.map((p) => `action.like.${p}%`).join(",");
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id, action, actor_id, entity_type, entity_id, diff, created_at")
        .or(orFilter)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  const filtered = (data ?? []).filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      r.action.toLowerCase().includes(q) ||
      (r.entity_id ?? "").toLowerCase().includes(q) ||
      (r.actor_id ?? "").toLowerCase().includes(q)
    );
  });

  const actionColor = (action: string) => {
    if (action.endsWith(".hidden") || action.endsWith(".locked")) return "destructive";
    if (action.endsWith(".dismissed")) return "secondary";
    if (action.endsWith(".actioned")) return "default";
    return "outline";
  };

  return (
    <main className="container mx-auto px-4 py-10 max-w-5xl">
      <header className="mb-6 flex items-center gap-3">
        <ScrollText className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Moderator Audit Log</h1>
          <p className="text-muted-foreground">
            Immutable record of every hide, lock, and report resolution from the forum moderation queue.
          </p>
        </div>
      </header>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={scope} onValueChange={(v) => setScope(v as Scope)}>
          <TabsList>
            {SCOPES.map((s) => (
              <TabsTrigger key={s.value} value={s.value}>
                {s.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Input
          placeholder="Filter by action, entity id, or moderator id"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">No moderation events yet.</div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => (
            <Card key={r.id}>
              <CardHeader className="py-3">
                <CardTitle className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <Badge variant={actionColor(r.action)} className="font-mono">
                    {r.action}
                  </Badge>
                  {r.entity_type && (
                    <span className="text-xs text-muted-foreground">
                      {r.entity_type}
                      {r.entity_id ? `:${r.entity_id.slice(0, 8)}` : ""}
                    </span>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString()}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="py-2 text-xs">
                <div className="mb-1 text-muted-foreground">
                  Moderator: <span className="font-mono">{r.actor_id ?? "system"}</span>
                </div>
                {r.diff != null && Object.keys(r.diff as object).length > 0 && (
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-muted/50 p-2">
                    {JSON.stringify(r.diff, null, 2)}
                  </pre>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
