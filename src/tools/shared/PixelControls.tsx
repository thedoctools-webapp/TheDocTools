import type { ReactNode } from "react";

/** A visible label above a group of pick-one buttons. */
export function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">{label}</p>
      {children}
    </div>
  );
}
