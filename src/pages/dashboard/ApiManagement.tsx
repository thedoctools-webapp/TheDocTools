import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Key, Plus, Copy, Trash2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const dayLabel = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short" });

const ApiManagement = () => {
  const { user } = useAuth();

  const { data: keys = [] } = useQuery({
    queryKey: ["api-keys", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("api_keys" as any)
        .select("*")
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!user?.id,
  });

  const keyIds = (keys as any[]).map((k) => k.id);

  const { data: apiUsageData = [] } = useQuery({
    queryKey: ["api-usage-7d", user?.id, keyIds.join(",")],
    enabled: !!user?.id,
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 864e5);
      let logs: any[] = [];
      if (keyIds.length) {
        const { data } = await supabase
          .from("api_request_logs" as any)
          .select("created_at")
          .in("api_key_id", keyIds)
          .gte("created_at", since.toISOString());
        logs = data || [];
      }
      const buckets: Record<string, number> = {};
      for (let i = 6; i >= 0; i--) {
        const d = new Date(Date.now() - i * 864e5);
        buckets[dayLabel(d)] = 0;
      }
      logs.forEach((r) => {
        const label = dayLabel(new Date(r.created_at));
        if (label in buckets) buckets[label]++;
      });
      return Object.entries(buckets).map(([day, requests]) => ({ day, requests }));
    },
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">API Management</h1>
            <p className="text-muted-foreground">Generate and manage your API keys</p>
          </div>
          <Button className="gap-2"><Plus className="h-4 w-4" /> New API Key</Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">API Usage (Last 7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={apiUsageData}>
                <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Line type="monotone" dataKey="requests" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Key className="h-4 w-4" /> API Keys
            </CardTitle>
          </CardHeader>
          <CardContent>
            {keys.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No API keys yet. Create one to get started.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Key</TableHead>
                    <TableHead>Rate Limit</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {keys.map((k: any) => (
                    <TableRow key={k.id}>
                      <TableCell className="font-medium">{k.name}</TableCell>
                      <TableCell className="font-mono text-xs">{k.key_hash?.slice(0, 16)}...</TableCell>
                      <TableCell>{k.rate_limit}/min</TableCell>
                      <TableCell>
                        <Badge variant={k.revoked ? "destructive" : "default"}>
                          {k.revoked ? "Revoked" : "Active"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" aria-label="Copy API key"><Copy className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" aria-label="Revoke API key"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ApiManagement;
