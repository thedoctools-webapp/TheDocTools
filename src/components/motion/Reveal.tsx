// Wave F - Motion primitives layered on the existing Tailwind keyframes.
// - Reveal   : single element fade/rise entrance (SSR-safe, honors reduced motion).
// - Stagger  : parent wrapper that cascades its direct children.
// - Transition: fade+slide swap driven by a `keyName` (e.g. route or state).
// Zero runtime deps: uses CSS animation utilities from tailwind.config.
import * as React from "react";
import { cn } from "@/lib/utils";

type Delay = 0 | 50 | 100 | 150 | 200 | 300 | 400;

const delayClass: Record<Delay, string> = {
  0: "",
  50: "[animation-delay:50ms]",
  100: "[animation-delay:100ms]",
  150: "[animation-delay:150ms]",
  200: "[animation-delay:200ms]",
  300: "[animation-delay:300ms]",
  400: "[animation-delay:400ms]",
};

interface RevealProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: React.ElementType;
  variant?: "fade" | "fadeUp" | "scale";
  delay?: Delay;
}

export const Reveal = React.forwardRef<HTMLDivElement, RevealProps>(
  ({ as: Comp = "div", variant = "fadeUp", delay = 0, className, ...props }, ref) => (
    <Comp
      ref={ref}
      className={cn(
        variant === "scale" ? "animate-scale-in" : "animate-fade-in",
        "motion-reduce:animate-none",
        delayClass[delay],
        className,
      )}
      {...props}
    />
  ),
);
Reveal.displayName = "Reveal";

interface StaggerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Ms between consecutive children. Defaults to 60ms. */
  step?: number;
  /** Element type of the parent. Children stay untouched otherwise. */
  as?: React.ElementType;
  /** Max delay cap so long lists do not feel sluggish. */
  cap?: number;
}

export function Stagger({ step = 60, cap = 400, as: Comp = "div", className, children, ...props }: StaggerProps) {
  const arr = React.Children.toArray(children);
  return (
    <Comp className={className} {...props}>
      {arr.map((child, i) => {
        const ms = Math.min(i * step, cap);
        return (
          <div
            key={(child as { key?: React.Key }).key ?? i}
            style={{ animationDelay: `${ms}ms` }}
            className="animate-fade-in motion-reduce:animate-none"
          >
            {child}
          </div>
        );
      })}
    </Comp>
  );
}

interface TransitionProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Change this to trigger the entrance animation (e.g. route path, tab). */
  keyName: string;
}

export function Transition({ keyName, className, children, ...props }: TransitionProps) {
  return (
    <div key={keyName} className={cn("animate-fade-in motion-reduce:animate-none", className)} {...props}>
      {children}
    </div>
  );
}
