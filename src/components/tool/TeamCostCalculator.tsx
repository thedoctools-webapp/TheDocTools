import { useMemo, useState } from "react";
import { Check, Minus, Users } from "lucide-react";
import { allTools } from "@/lib/toolCategories";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

type Plan = {
  slug: string;
  name: string;
  monthlyPerSeat: number; // in whole currency units
  yearlyPerSeat: number; // billed yearly, per seat per month equivalent
  blurb: string;
  perks: string[];
  missing: string[];
  highlight?: boolean;
};

const PLANS: Plan[] = [
  {
    slug: "free",
    name: "Free",
    monthlyPerSeat: 0,
    yearlyPerSeat: 0,
    blurb: "Everything you need for occasional work.",
    perks: [`All ${allTools.length}+ tools`, "Files up to 25 MB", "Browser-only processing"],
    missing: ["Team workspace", "Priority support"],
  },
  {
    slug: "pro",
    name: "Pro",
    monthlyPerSeat: 6,
    yearlyPerSeat: 5,
    blurb: "For people who use the tools every day.",
    perks: ["Unlimited tasks", "Files up to 500 MB", "Batch processing", "Priority support"],
    missing: ["Central billing"],
    highlight: true,
  },
  {
    slug: "business",
    name: "Business",
    monthlyPerSeat: 12,
    yearlyPerSeat: 10,
    blurb: "For teams that need shared workspaces.",
    perks: [
      "Everything in Pro",
      "Shared team workspace",
      "Roles and permissions",
      "Central billing and invoices",
    ],
    missing: [],
  },
];

const money = (n: number) =>
  n === 0 ? "$0" : `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/**
 * Cost calculator for the catalog page: pick a team size and billing period,
 * see the monthly cost per member and the total, side by side across plans.
 * Prices are the published preview prices while paid plans roll out.
 */
export default function TeamCostCalculator() {
  const [seats, setSeats] = useState(5);
  const [yearly, setYearly] = useState(false);

  const rows = useMemo(
    () =>
      PLANS.map((p) => {
        const perSeat = yearly ? p.yearlyPerSeat : p.monthlyPerSeat;
        const monthlyTotal = perSeat * seats;
        const annualTotal = monthlyTotal * 12;
        const savings = yearly ? (p.monthlyPerSeat - p.yearlyPerSeat) * seats * 12 : 0;
        return { plan: p, perSeat, monthlyTotal, annualTotal, savings };
      }),
    [seats, yearly]
  );

  return (
    <section aria-labelledby="team-cost" className="rounded-2xl border bg-card p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="team-cost" className="font-display text-xl font-semibold text-foreground">
            <Users className="mr-2 inline h-5 w-5 text-primary" aria-hidden="true" />
            What would this cost my team?
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Drag to set your team size and compare plans. All tools are free today | paid plans are
            preview pricing.
          </p>
        </div>
        <div className="inline-flex rounded-full border p-0.5" role="group" aria-label="Billing period">
          <button
            type="button"
            aria-pressed={!yearly}
            onClick={() => setYearly(false)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              !yearly ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            )}
          >
            Monthly
          </button>
          <button
            type="button"
            aria-pressed={yearly}
            onClick={() => setYearly(true)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              yearly ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            )}
          >
            Yearly
          </button>
        </div>
      </div>

      <div className="mt-5 max-w-md">
        <label htmlFor="team-seats" className="flex items-baseline justify-between text-sm">
          <span className="text-muted-foreground">Team members</span>
          <span className="font-semibold text-foreground">{seats}</span>
        </label>
        <Slider
          id="team-seats"
          aria-label="Team members"
          className="mt-3"
          min={1}
          max={100}
          step={1}
          value={[seats]}
          onValueChange={([v]) => setSeats(v)}
          aria-label="Number of team members"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {rows.map(({ plan, perSeat, monthlyTotal, annualTotal, savings }) => (
          <div
            key={plan.slug}
            className={cn(
              "flex h-full flex-col rounded-xl border p-4",
              plan.highlight ? "border-primary/60 bg-primary/5" : "bg-background"
            )}
          >
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">{plan.name}</h3>
              {plan.highlight && (
                <Badge className="h-4 px-1.5 text-[10px]">Most popular</Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{plan.blurb}</p>

            <p className="mt-3 text-2xl font-bold text-foreground">
              {money(perSeat)}
              <span className="text-xs font-normal text-muted-foreground"> / member / month</span>
            </p>
            <p className="mt-1 text-sm text-foreground">
              {money(monthlyTotal)}
              <span className="text-xs text-muted-foreground"> per month for {seats} members</span>
            </p>
            <p className="text-xs text-muted-foreground">{money(annualTotal)} per year</p>
            {savings > 0 && (
              <p className="mt-1 text-xs font-medium text-primary">
                Saves {money(savings)} a year vs monthly
              </p>
            )}

            <ul className="mt-4 space-y-1.5 text-xs">
              {plan.perks.map((f) => (
                <li key={f} className="flex items-start gap-2 text-foreground">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  {f}
                </li>
              ))}
              {plan.missing.map((f) => (
                <li key={f} className="flex items-start gap-2 text-muted-foreground">
                  <Minus className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>

            <Button asChild variant={plan.highlight ? "default" : "outline"} size="sm" className="mt-4 w-full">
              <a href="/pricing">See plan details</a>
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
}
