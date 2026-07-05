import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { Code2, KeyRound, Terminal, Book } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

const ENDPOINTS = [
  { method: "GET", path: "/ping", desc: "Health check + your user_id and scopes." },
  { method: "GET", path: "/me", desc: "Your profile (id, email, full_name)." },
  { method: "GET", path: "/tools", desc: "List all published tools (up to 100)." },
];

const BASE = `${(import.meta as any).env?.VITE_SUPABASE_URL ?? "https://<project>.supabase.co"}/functions/v1/api-gateway`;

export default function Developers() {
  const { user } = useAuth();

  const { data: logs } = useQuery({
    queryKey: ["api_request_logs", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from("api_request_logs")
        .select("created_at, status_code, endpoint")
        .eq("user_id", user!.id)
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(2000);
      if (error) throw error;
      return data;
    },
  });

  const chart = useMemo(() => {
    const days: Record<string, { day: string; requests: number; errors: number }> = {};
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
      days[d] = { day: d.slice(5), requests: 0, errors: 0 };
    }
    for (const l of logs ?? []) {
      const key = l.created_at.slice(0, 10);
      if (!days[key]) continue;
      days[key].requests++;
      if ((l.status_code ?? 0) >= 400) days[key].errors++;
    }
    return Object.values(days);
  }, [logs]);

  const totals = useMemo(() => {
    const total = logs?.length ?? 0;
    const errors = logs?.filter((l) => (l.status_code ?? 0) >= 400).length ?? 0;
    return { total, errors, successRate: total ? Math.round(((total - errors) / total) * 100) : 100 };
  }, [logs]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-5xl">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Code2 className="h-6 w-6 text-primary" />
            <h1 className="text-4xl font-bold">Developer Portal</h1>
          </div>
          <p className="text-muted-foreground">Build on top of DocTools with our REST API.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3"><KeyRound className="h-4 w-4" /> <span className="font-semibold">Get an API key</span></div>
            <p className="text-sm text-muted-foreground mb-3">Create scoped keys with per-key rate limits.</p>
            <Link to="/dashboard/api-keys" className="text-sm text-primary hover:underline">Manage keys -&gt;</Link>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3"><Terminal className="h-4 w-4" /> <span className="font-semibold">Base URL</span></div>
            <code className="block text-xs bg-muted rounded p-2 break-all">{BASE}</code>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3"><Book className="h-4 w-4" /> <span className="font-semibold">Authentication</span></div>
            <p className="text-sm text-muted-foreground">Send <code className="text-xs">Authorization: Bearer &lt;key&gt;</code>.</p>
          </Card>
        </div>

        <h2 className="text-xl font-semibold mb-3">Endpoints</h2>
        <div className="space-y-2 mb-8">
          {ENDPOINTS.map((e) => (
            <Card key={e.path} className="p-4 flex items-start gap-3">
              <Badge>{e.method}</Badge>
              <div className="flex-1 min-w-0">
                <code className="text-sm font-mono">{e.path}</code>
                <p className="text-sm text-muted-foreground mt-1">{e.desc}</p>
              </div>
            </Card>
          ))}
        </div>

        <h2 className="text-xl font-semibold mb-3">Quick start</h2>
        <Card className="p-4 mb-8">
          <pre className="text-xs overflow-x-auto"><code>{`curl "${BASE}/tools" \\
  -H "Authorization: Bearer $DOCTOOLS_API_KEY"`}</code></pre>
        </Card>

        {user && (
          <>
            <h2 className="text-xl font-semibold mb-3">Your usage (last 14 days)</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <Card className="p-5">
                <p className="text-xs text-muted-foreground">Total requests</p>
                <p className="text-2xl font-bold mt-1">{totals.total}</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-muted-foreground">Errors (4xx/5xx)</p>
                <p className="text-2xl font-bold mt-1">{totals.errors}</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-muted-foreground">Success rate</p>
                <p className="text-2xl font-bold mt-1">{totals.successRate}%</p>
              </Card>
            </div>
            <Card className="p-4">
              <div style={{ width: "100%", height: 240 }}>
                <ResponsiveContainer>
                  <LineChart data={chart}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="day" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Line type="monotone" dataKey="requests" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="errors" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
