// Wave 2 | Dead-letter queue admin.
// Lists dead outbox_events and webhook_deliveries; admins can redrive rows
// back to 'pending' via SECURITY DEFINER RPCs.

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { RefreshCcw, RotateCcw } from "lucide-react";

interface DeadLetterRow {
  source: "outbox" | "webhook";
  id: string;
  name: string;
  version: number | null;
  attempts: number;
  max_attempts: number;
  last_error: string | null;
  created_at: string;
  last_failed_at: string;
}

export default function AdminDlq() {
  const [rows, setRows] = useState<DeadLetterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    const { data, error } = await supabase
      .from("dead_letter_events" as never)
      .select("*")
      .order("last_failed_at", { ascending: false })
      .limit(200);
    setLoading(false);
    if (error) {
      toast({ title: "Failed to load DLQ", description: error.message, variant: "destructive" });
      return;
    }
    setRows((data ?? []) as unknown as DeadLetterRow[]);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function redrive(row: DeadLetterRow) {
    setBusy(row.id);
    const rpc = row.source === "outbox" ? "redrive_outbox_event" : "redrive_webhook_delivery";
    const { error } = await supabase.rpc(rpc as never, { _id: row.id } as never);
    setBusy(null);
    if (error) {
      toast({ title: "Redrive failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Redriven", description: `${row.source}:${row.name} → pending` });
    refresh();
  }

  const outbox = useMemo(() => rows.filter((r) => r.source === "outbox"), [rows]);
  const webhooks = useMemo(() => rows.filter((r) => r.source === "webhook"), [rows]);

  return (
    <div className="container mx-auto max-w-6xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Dead-letter queue</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Events and webhook deliveries that exhausted their retry budget. Redrive to requeue.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
          <RefreshCcw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="outbox">
        <TabsList>
          <TabsTrigger value="outbox">Outbox events ({outbox.length})</TabsTrigger>
          <TabsTrigger value="webhooks">Webhook deliveries ({webhooks.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="outbox" className="mt-4">
          <DlqTable rows={outbox} onRedrive={redrive} busyId={busy} />
        </TabsContent>
        <TabsContent value="webhooks" className="mt-4">
          <DlqTable rows={webhooks} onRedrive={redrive} busyId={busy} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DlqTable({
  rows,
  onRedrive,
  busyId,
}: {
  rows: DeadLetterRow[];
  onRedrive: (r: DeadLetterRow) => void;
  busyId: string | null;
}) {
  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="py-16 text-center text-muted-foreground">
          Nothing dead. The pipeline is clean.
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <Card key={`${row.source}:${row.id}`}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base font-mono">
                {row.name}
                {row.version != null && (
                  <span className="text-muted-foreground ml-2">v{row.version}</span>
                )}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="destructive">dead</Badge>
                <Badge variant="outline">
                  {row.attempts}/{row.max_attempts} attempts
                </Badge>
                <Button
                  size="sm"
                  onClick={() => onRedrive(row)}
                  disabled={busyId === row.id}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Redrive
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <div className="text-muted-foreground font-mono text-xs break-all">{row.id}</div>
            {row.last_error && (
              <pre className="bg-muted/50 rounded p-2 text-xs whitespace-pre-wrap max-h-32 overflow-auto">
                {row.last_error}
              </pre>
            )}
            <div className="text-xs text-muted-foreground">
              Failed at {new Date(row.last_failed_at).toLocaleString()}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
