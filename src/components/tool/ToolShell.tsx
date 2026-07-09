// Wave J - ToolShell composition. Every processing tool follows the same
// visual arc: Input zone -> Options -> Preview -> Output. This primitive
// makes that arc explicit so tool pages stop hand-rolling wrappers with
// inconsistent spacing, headings, and mobile behavior.
//
// Sections are optional; render only the ones the tool needs. On mobile
// everything stacks; on desktop the Options rail can float to the right
// via the `sidebar` variant.
import * as React from "react";
import { cn } from "@/lib/utils";

interface ToolShellProps {
  input?: React.ReactNode;
  options?: React.ReactNode;
  preview?: React.ReactNode;
  output?: React.ReactNode;
  /** Layout mode: `stacked` (default) or `sidebar` (options on the right). */
  variant?: "stacked" | "sidebar";
  className?: string;
}

function Section({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("space-y-3", className)}>
      <h2
        id={id}
        className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

export function ToolShell({ input, options, preview, output, variant = "stacked", className }: ToolShellProps) {
  if (variant === "sidebar" && options) {
    return (
      <div className={cn("grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]", className)}>
        <div className="space-y-8">
          {input ? <Section id="tool-input" title="Input">{input}</Section> : null}
          {preview ? <Section id="tool-preview" title="Preview">{preview}</Section> : null}
          {output ? <Section id="tool-output" title="Result">{output}</Section> : null}
        </div>
        <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
          <Section id="tool-options" title="Options">{options}</Section>
        </aside>
      </div>
    );
  }

  return (
    <div className={cn("space-y-8", className)}>
      {input ? <Section id="tool-input" title="Input">{input}</Section> : null}
      {options ? <Section id="tool-options" title="Options">{options}</Section> : null}
      {preview ? <Section id="tool-preview" title="Preview">{preview}</Section> : null}
      {output ? <Section id="tool-output" title="Result">{output}</Section> : null}
    </div>
  );
}
