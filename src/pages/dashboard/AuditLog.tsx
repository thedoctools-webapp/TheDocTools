// Personal audit log viewer: shows the user their own actions from audit_logs.
// RLS scopes reads to the actor.
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollText } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface LogRow {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  diff: any;
  ip_address: string | null;
  created_at: string;
}

export default function AuditLog() {
  const { user, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("audit_logs")
        .select("id, action, entity_type, entity_id, diff, ip_address, created_at")
        .eq("actor_id", user.id)
        .order("created_at", { ascending: false })
        .limit(200);
      setRows((data as LogRow[]) ?? []);
      setLoading(false);
    })();
  }, [user]);

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const q = filter.trim().toLowerCase();
  const filtered = q
    ? rows.filter((r) =>
        [r.action, r.entity_type, r.entity_id].some((v) => v?.toLowerCase().includes(q)),
      )
    : rows;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-10">
        <div className="container max-w-4xl">
          <div className="mb-6">
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <ScrollText className="h-7 w-7 text-primary" /> Activity log
            </h1>
            <p className="text-muted-foreground mt-1">
              Last 200 actions taken on your account. Filter by action or entity.
            </p>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="text-base">Events ({filtered.length})</CardTitle>
                <Input
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Filter by action or entity"
                  className="max-w-xs h-8 text-sm"
                />
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
                </div>
              ) : filtered.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">No events yet.</p>
              ) : (
                <ul className="divide-y">
                  {filtered.map((r) => (
                    <li key={r.id} className="py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="font-mono text-[10px]">{r.action}</Badge>
                        {r.entity_type && (
                          <span className="text-xs text-muted-foreground">
                            on <code>{r.entity_type}</code>
                            {r.entity_id && ` #${r.entity_id.slice(0, 8)}`}
                          </span>
                        )}
                        <span className="ml-auto text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                        </span>
                      </div>
                      {r.ip_address && (
                        <div className="mt-1 text-[11px] text-muted-foreground font-mono">
                          from {r.ip_address}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
}
