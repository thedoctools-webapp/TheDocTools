// Recent webhook deliveries for webhooks the signed-in user manages.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Panel, EmptyState } from "@/pages/dash/dashUi";

type Delivery = {
  id: string; event: string; status: string | null; response_status: number | null;
  attempts: number | null; last_error: string | null; created_at: string;
};

const WebhookDeliveries = () => {
  const [failedOnly, setFailedOnly] = useState(false);
  const { data = [], isLoading } = useQuery({
    queryKey: ["dash-webhook-deliveries", failedOnly],
    queryFn: async () => {
      let q = supabase
        .from("webhook_deliveries")
        .select("id, event, status, response_status, attempts, last_error, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (failedOnly) q = q.in("status", ["failed", "dead", "dead_lettered", "retrying"]);
      const { data } = await q;
      return (data ?? []) as Delivery[];
    },
  });

  return (
    <div className="mt-4">
      <Panel
        title="Webhook deliveries"
        actions={
          <Button size="sm" variant={failedOnly ? "default" : "ghost"} onClick={() => setFailedOnly((v) => !v)}>
            {failedOnly ? "Showing problems" : "Show problems only"}
          </Button>
        }
      >
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading deliveries...</p>
        ) : data.length === 0 ? (
          <EmptyState title="No deliveries yet" hint="Deliveries appear here once one of your webhooks fires." />
        ) : (
          <ul className="divide-y">
            {data.map((d) => {
              const ok = d.response_status !== null && d.response_status >= 200 && d.response_status < 300;
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-mono text-foreground">{d.event}</span>
                  <Badge variant={ok ? "outline" : "destructive"}>{d.response_status ?? d.status ?? "pending"}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {d.attempts ?? 0} tries | {new Date(d.created_at).toLocaleString()}
                  </span>
                  {d.last_error && <p className="w-full truncate text-xs text-muted-foreground">{d.last_error}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
};

export default WebhookDeliveries;
