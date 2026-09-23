// Phase 7/9 | Plans page fed live from the plans table. Checkout is a scaffold:
// no payment provider is attached yet, so the action records intent only.
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, EmptyState } from "./dashUi";

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD" }).format(
    cents / 100,
  );

const Plans = () => {
  const { data = [] } = useQuery({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const { data } = await supabase
        .from("plans")
        .select("id, code, name, description, price_cents, currency, interval, features, sort_order")
        .eq("is_active", true)
        .order("sort_order");
      return data ?? [];
    },
  });

  return (
    <>
      <PageHeading title="Plans" description="Pricing comes straight from the plans table." />
      {data.length === 0 ? (
        <EmptyState title="No plans published yet" hint="An admin can add them under Billing & plans." />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {data.map((p) => {
            const features = Array.isArray(p.features)
              ? (p.features as unknown[]).map(String)
              : Object.keys((p.features ?? {}) as Record<string, unknown>);
            return (
              <div key={p.id} className="flex flex-col rounded-xl border bg-card p-5">
                <h2 className="font-display text-lg font-bold text-foreground">{p.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
                <p className="mt-4 font-display text-3xl font-bold text-foreground">
                  {money(p.price_cents ?? 0, p.currency ?? "USD")}
                  <span className="ml-1 text-sm font-normal text-muted-foreground">
                    /{p.interval ?? "month"}
                  </span>
                </p>
                {features.length > 0 && (
                  <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
                    {features.slice(0, 6).map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 text-primary" aria-hidden="true" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Button
                  className="mt-6"
                  onClick={() =>
                    toast.info("Checkout is not connected yet", {
                      description: "A payment provider can be attached without any rework.",
                    })
                  }
                >
                  Choose {p.name}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};

export default Plans;
