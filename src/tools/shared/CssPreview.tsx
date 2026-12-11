import type { CSSProperties } from "react";

/**
 * A live sample box for CSS generators. `make` is the tool's own engine function, so the style
 * only ever holds values the engine has parsed; while a setting is unreadable it shows a hint instead.
 */
export function CssPreview({ make, label }: { make: () => CSSProperties; label: string }) {
  let style: CSSProperties | null = null;
  try { style = make(); } catch { style = null; }
  return (
    <div className="flex min-h-56 items-center justify-center rounded-md border border-border bg-muted p-8" role="img" aria-label={style ? label : `${label}: not shown until every setting can be read`}>
      {style ? <div className="h-36 w-36 max-w-full border border-border bg-card sm:w-56" style={style} /> : <p className="text-sm text-muted-foreground">The preview returns when every setting can be read.</p>}
    </div>
  );
}
