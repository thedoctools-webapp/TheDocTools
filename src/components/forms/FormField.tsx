// Wave H - FormField primitive. Composes label + control + description +
// error + hint with correct ARIA wiring (aria-describedby, aria-invalid,
// aria-required). Consumers pass any input as `children` via render-prop
// so the field works with plain <Input>, <Textarea>, <Select>, or a
// custom control. This is the low-level primitive; forms using
// react-hook-form should keep using `@/components/ui/form` which already
// handles context — FormField is for standalone inputs (search bars,
// tool option panels, quick modals) where dragging in RHF is overkill.
import * as React from "react";
import { useId } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FormFieldProps {
  label: React.ReactNode;
  description?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  required?: boolean;
  /** Hide the visible label; still exposed to assistive tech. */
  labelHidden?: boolean;
  className?: string;
  /**
   * Render-prop that receives the wired props (`id`, `aria-describedby`,
   * `aria-invalid`, `aria-required`) and returns the control.
   */
  children: (props: {
    id: string;
    "aria-describedby"?: string;
    "aria-invalid"?: true;
    "aria-required"?: true;
  }) => React.ReactNode;
}

export function FormField({
  label,
  description,
  hint,
  error,
  required,
  labelHidden,
  className,
  children,
}: FormFieldProps) {
  const id = useId();
  const descId = description ? `${id}-desc` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [descId, hintId, errId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className={cn(labelHidden && "sr-only")}>
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-0.5 text-destructive">
            *
          </span>
        ) : null}
      </Label>
      {description ? (
        <p id={descId} className="text-xs text-muted-foreground">
          {description}
        </p>
      ) : null}
      {children({
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
        "aria-required": required ? true : undefined,
      })}
      {hint && !error ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errId} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
