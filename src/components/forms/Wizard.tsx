// Wave H - Multi-step wizard primitive. Renders a numbered step indicator,
// keeps track of the current step, exposes next/back/goto handlers, and
// slots per-step content plus a footer for actions. Pages compose their
// own validation between steps by calling `next()` conditionally.
import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface WizardStep {
  id: string;
  title: string;
  description?: string;
  content: React.ReactNode;
}

interface WizardProps {
  steps: WizardStep[];
  value?: number;
  onValueChange?: (index: number) => void;
  className?: string;
  /** Rendered under the current step (Back / Next buttons live here). */
  footer?: (ctx: {
    index: number;
    step: WizardStep;
    isFirst: boolean;
    isLast: boolean;
    next: () => void;
    back: () => void;
    goTo: (i: number) => void;
  }) => React.ReactNode;
}

export function Wizard({ steps, value, onValueChange, className, footer }: WizardProps) {
  const [internal, setInternal] = React.useState(0);
  const index = value ?? internal;
  const setIndex = (i: number) => {
    const clamped = Math.max(0, Math.min(steps.length - 1, i));
    onValueChange?.(clamped);
    if (value === undefined) setInternal(clamped);
  };

  const step = steps[index];
  const isFirst = index === 0;
  const isLast = index === steps.length - 1;

  return (
    <div className={cn("space-y-8", className)}>
      <ol className="flex flex-wrap items-center gap-x-4 gap-y-3" aria-label="Progress">
        {steps.map((s, i) => {
          const complete = i < index;
          const current = i === index;
          return (
            <li key={s.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  complete && "border-primary bg-primary text-primary-foreground",
                  current && "border-primary text-primary",
                  !complete && !current && "border-border text-muted-foreground",
                )}
              >
                {complete ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : i + 1}
              </button>
              <span
                className={cn(
                  "text-sm",
                  current ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                {s.title}
              </span>
              {i < steps.length - 1 ? (
                <span className="ml-2 hidden h-px w-8 bg-border sm:inline-block" aria-hidden="true" />
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="space-y-2">
        {step.description ? (
          <p className="text-sm text-muted-foreground">{step.description}</p>
        ) : null}
        <div>{step.content}</div>
      </div>

      {footer ? (
        <div className="flex items-center justify-between border-t pt-4">
          {footer({
            index,
            step,
            isFirst,
            isLast,
            next: () => setIndex(index + 1),
            back: () => setIndex(index - 1),
            goTo: setIndex,
          })}
        </div>
      ) : null}
    </div>
  );
}
