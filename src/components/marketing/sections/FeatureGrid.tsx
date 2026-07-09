// Wave K - Feature grid. Renders a responsive icon + title + description
// grid for landing pages and marketing articles. Columns cap at 3 on
// desktop by default; use `cols={4}` for denser feature matrices.
import * as React from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

export interface FeatureItem {
  icon?: LucideIcon;
  title: React.ReactNode;
  description: React.ReactNode;
}

interface FeatureGridProps {
  items: FeatureItem[];
  cols?: 2 | 3 | 4;
  variant?: "card" | "plain";
  className?: string;
}

const colClass: Record<2 | 3 | 4, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

export function FeatureGrid({ items, cols = 3, variant = "card", className }: FeatureGridProps) {
  return (
    <ul className={cn("grid gap-6", colClass[cols], className)}>
      {items.map((f, i) => {
        const Icon = f.icon;
        const body = (
          <>
            {Icon ? (
              <div
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-semibold text-foreground">{f.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{f.description}</p>
            </div>
          </>
        );

        return (
          <li key={i} className="h-full">
            {variant === "card" ? (
              <Card elevation="surface" className="flex h-full flex-col gap-4 p-5">
                {body}
              </Card>
            ) : (
              <div className="flex flex-col gap-3">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
