// Phase 4/9 | Billing & plans. Plans are editable here; subscriptions and
// invoices are read-only because the payment provider stays the source of
// truth once one is attached.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel, EmptyState } from "../dashUi";

const AdminBilling = () => {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Record<string, number>>({});

  const { data: plans = [] } = useQuery({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const { data } = await supabase
        .from("plans")
        .select("id, code, name, price_cents, currency, interval, is_active, sort_order")
        .order("sort_order");
      return data ?? [];
    },
  });

  const { data: subs = [] } = useQuery({
    queryKey: ["admin-subs"],
    queryFn: async () => {
      const { data } = await supabase
        .from("subscriptions")
        .select("id, status, plan_id, current_period_end, provider")
        .order("created_at", { ascending: false })
        .limit(25);
      return data ?? [];
    },
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ["admin-invoices"],
    queryFn: async () => {
      const { data } = await supabase
        .from("invoices")
        .select("id, number, amount_cents, currency, status, issued_at")
        .order("created_at", { ascending: false })
        .limit(25);
      return data ?? [];
    },
  });

  const savePrice = async (id: string, code: string) => {
    const cents = draft[id];
    if (cents === undefined) return;
    const { error } = await supabase.from("plans").update({ price_cents: cents }).eq("id", id);
    if (error) {
      toast.error("Could not save the price", { description: error.message });
      return;
    }
    await supabase.rpc("log_audit", {
      _action: "admin.plan.price",
      _entity_type: "plan",
      _entity_id: id,
      _diff: { code, price_cents: cents } as never,
    });
    toast.success("Price saved");
    qc.invalidateQueries({ queryKey: ["admin-plans"] });
  };

  return (
    <>
      <PageHeading
        title="Billing & plans"
        description="Prices are held in whole cents. No payment provider is connected yet."
      />

      <div className="grid gap-4">
        <Panel title="Plans">
          {plans.length === 0 ? (
            <EmptyState title="No plans yet" />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Interval</TableHead>
                    <TableHead>Price (cents)</TableHead>
                    <TableHead className="text-right">Save</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{p.interval}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          className="w-28"
                          aria-label={`Price in cents for ${p.name}`}
                          defaultValue={p.price_cents ?? 0}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, [p.id]: Number(e.target.value) }))
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => savePrice(p.id, p.code)}>
                          Save
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Panel>

        <Panel title="Subscriptions (read-only)">
          {subs.length === 0 ? (
            <EmptyState title="No subscriptions recorded" />
          ) : (
            <ul className="space-y-1 text-sm text-muted-foreground">
              {subs.map((s) => (
                <li key={s.id}>
                  {s.status} | {s.provider ?? "none"} | renews{" "}
                  {s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : "-"}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Invoices (read-only)">
          {invoices.length === 0 ? (
            <EmptyState title="No invoices recorded" />
          ) : (
            <ul className="space-y-1 text-sm text-muted-foreground">
              {invoices.map((i) => (
                <li key={i.id}>
                  {i.number ?? i.id.slice(0, 8)} | {(i.amount_cents ?? 0) / 100}{" "}
                  {i.currency ?? "USD"} | {i.status}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
};

export default AdminBilling;
