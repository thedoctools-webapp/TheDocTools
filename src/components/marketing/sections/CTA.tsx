// Wave K - CTA banner. Full-bleed section for landing / pricing / docs
// bottoms. Composes SectionHeader spacing so tone matches the rest of the
// marketing library. Primary + secondary action slots keep the choice
// architecture predictable.
import * as React from "react";
import { cn } from "@/lib/utils";

interface CTAProps {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  tone?: "default" | "primary" | "subtle";
  className?: string;
}

const toneClass: Record<NonNullable<CTAProps["tone"]>, string> = {
  default: "border bg-card",
  subtle: "bg-muted/60",
  primary: "border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-background",
};

export function CTA({
  eyebrow,
  title,
  description,
  primaryAction,
  secondaryAction,
  tone = "default",
  className,
}: CTAProps) {
  return (
    <section
      className={cn(
        "rounded-2xl px-6 py-12 text-center sm:px-12 sm:py-16",
        toneClass[tone],
        className,
      )}
    >
      <div className="mx-auto max-w-2xl space-y-4">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
        ) : null}
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {title}
        </h2>
        {description ? (
          <p className="text-base leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
        {(primaryAction || secondaryAction) && (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {primaryAction}
            {secondaryAction}
          </div>
        )}
      </div>
    </section>
  );
}
