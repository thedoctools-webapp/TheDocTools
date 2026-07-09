// Wave D - Layout primitives that give every route a shared shell. Instead
// of each page hand-rolling container widths, header spacing, and vertical
// rhythm, they compose PageContainer > PageHeader/PageSection/PageBody.
// The width tokens map to the design system's max-width scale so density
// stays consistent across marketing, tool, and dashboard surfaces.
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const containerVariants = cva("mx-auto w-full px-4 sm:px-6 lg:px-8", {
  variants: {
    width: {
      sm: "max-w-3xl",
      md: "max-w-5xl",
      lg: "max-w-6xl",
      xl: "max-w-7xl",
      full: "max-w-none",
    },
    density: {
      comfortable: "py-8 sm:py-10 lg:py-12",
      compact: "py-4 sm:py-6",
      flush: "py-0",
    },
  },
  defaultVariants: { width: "lg", density: "comfortable" },
});

export interface PageContainerProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof containerVariants> {
  as?: React.ElementType;
}

export const PageContainer = React.forwardRef<HTMLDivElement, PageContainerProps>(
  ({ as: Comp = "div", className, width, density, ...props }, ref) => (
    <Comp ref={ref} className={cn(containerVariants({ width, density, className }))} {...props} />
  ),
);
PageContainer.displayName = "PageContainer";

interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
  align?: "left" | "center";
}

export const PageHeader = React.forwardRef<HTMLDivElement, PageHeaderProps>(
  ({ title, description, eyebrow, actions, align = "left", className, ...props }, ref) => (
    <header
      ref={ref}
      className={cn(
        "flex flex-col gap-4 pb-6 sm:pb-8 md:flex-row md:items-end md:justify-between",
        align === "center" && "md:flex-col md:items-center md:text-center",
        className,
      )}
      {...props}
    >
      <div className={cn("space-y-2", align === "center" && "mx-auto max-w-2xl")}>
        {eyebrow ? (
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  ),
);
PageHeader.displayName = "PageHeader";

export const PageBody = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("space-y-8", className)} {...props} />
  ),
);
PageBody.displayName = "PageBody";

interface PageSectionProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}

export const PageSection = React.forwardRef<HTMLElement, PageSectionProps>(
  ({ title, description, actions, className, children, ...props }, ref) => (
    <section ref={ref} className={cn("space-y-4", className)} {...props}>
      {(title || description || actions) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            {title ? (
              <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="text-sm text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      )}
      {children}
    </section>
  ),
);
PageSection.displayName = "PageSection";

/**
 * Convenience wrapper: header + body inside a container. Use when a page
 * needs the standard scaffold in one line. Pages needing custom widths
 * per-section can still compose PageContainer/PageHeader/PageBody manually.
 */
export function PageShell({
  width,
  density,
  header,
  children,
  className,
}: {
  width?: PageContainerProps["width"];
  density?: PageContainerProps["density"];
  header?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <PageContainer width={width} density={density} className={className}>
      {header}
      <PageBody>{children}</PageBody>
    </PageContainer>
  );
}
