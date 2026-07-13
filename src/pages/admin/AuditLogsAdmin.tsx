import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

type AuditLog = {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  diff: unknown;
  ip_address: string | null;
  created_at: string;
};

export default function AuditLogsAdmin() {
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "audit-logs", entityType, action],
    queryFn: async () => {
      let q = supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (entityType.trim()) q = q.eq("entity_type", entityType.trim());
      if (action.trim()) q = q.ilike("action", `%${action.trim()}%`);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as AuditLog[];
    },
  });

  return (
    <main className="container mx-auto px-4 py-10 max-w-5xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Audit Logs</h1>
        <p className="text-muted-foreground">Recent administrative and system actions.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
        <Input
          placeholder="Filter by entity type (e.g. tool, org)"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
        />
        <Input
          placeholder="Filter by action (e.g. update)"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      ) : (
        <div className="space-y-2">
          {(data ?? []).map((l) => (
            <Card key={l.id}>
              <CardHeader className="py-3">
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="font-mono text-xs">{l.action}</Badge>
                    {l.entity_type && (
                      <Badge variant="secondary" className="text-xs">
                        {l.entity_type}{l.entity_id ? `:${l.entity_id.slice(0, 8)}` : ""}
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(l.created_at).toLocaleString()}
                  </span>
                </div>
              </CardHeader>
              {l.diff && Object.keys(l.diff as object).length > 0 && (
                <CardContent className="py-2">
                  <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-40">
                    {JSON.stringify(l.diff, null, 2)}
                  </pre>
                </CardContent>
              )}
            </Card>
          ))}
          {data && data.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">No matching audit records.</div>
          )}
        </div>
      )}
    </main>
  );
}
