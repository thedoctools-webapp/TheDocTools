import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "fadeUp" | "fadeIn" | "scaleIn" | "stagger" | "hoverLift";

interface MotionProps extends HTMLAttributes<HTMLDivElement> {
  variant?: Variant;
  delay?: 0 | 75 | 150 | 225 | 300;
  as?: "div" | "section" | "article" | "li";
}

const variantClasses: Record<Variant, string> = {
  fadeUp: "animate-fade-in motion-reduce:animate-none",
  fadeIn: "animate-fade-in motion-reduce:animate-none",
  scaleIn: "animate-scale-in motion-reduce:animate-none",
  stagger: "animate-fade-in motion-reduce:animate-none",
  hoverLift: "hover-scale motion-reduce:transition-none",
};

const delayClasses: Record<NonNullable<MotionProps["delay"]>, string> = {
  0: "",
  75: "[animation-delay:75ms]",
  150: "[animation-delay:150ms]",
  225: "[animation-delay:225ms]",
  300: "[animation-delay:300ms]",
};

/**
 * Lightweight motion primitive built on the existing Tailwind keyframes.
 * No runtime dep. Respects `prefers-reduced-motion` automatically.
 *
 * Usage:
 *   <Motion variant="fadeUp" delay={150}>...</Motion>
 */
const Motion = forwardRef<HTMLDivElement, MotionProps>(
  ({ variant = "fadeUp", delay = 0, as = "div", className, children, ...rest }, ref) => {
    const Tag = as as any;
    return (
      <Tag
        ref={ref}
        className={cn(variantClasses[variant], delayClasses[delay], className)}
        {...rest}
      >
        {children}
      </Tag>
    );
  },
);
Motion.displayName = "Motion";

export default Motion;
