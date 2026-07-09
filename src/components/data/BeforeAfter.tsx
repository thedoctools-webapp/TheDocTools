// Wave I - Before/After comparison slider used by image + PDF tools that
// produce a visually diff-able output (compress, upscale, redact, remove
// background). Uses a native <input type="range"> for keyboard + screen
// reader support and clips the "after" image with a CSS clip-path so no
// runtime canvas work is required.
import * as React from "react";
import { cn } from "@/lib/utils";

interface BeforeAfterProps {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt?: string;
  afterAlt?: string;
  className?: string;
  /** Initial slider position (0-100). */
  initial?: number;
  aspectClassName?: string;
}

export function BeforeAfter({
  beforeSrc,
  afterSrc,
  beforeAlt = "Original",
  afterAlt = "Processed result",
  className,
  initial = 50,
  aspectClassName = "aspect-video",
}: BeforeAfterProps) {
  const [pos, setPos] = React.useState(initial);

  return (
    <figure
      className={cn(
        "relative w-full overflow-hidden rounded-xl border bg-muted",
        aspectClassName,
        className,
      )}
    >
      <img
        src={beforeSrc}
        alt={beforeAlt}
        className="absolute inset-0 size-full object-cover"
        draggable={false}
      />
      <img
        src={afterSrc}
        alt={afterAlt}
        className="absolute inset-0 size-full object-cover"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        draggable={false}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 w-0.5 bg-primary shadow-[0_0_0_1px_hsl(var(--background))]"
        style={{ left: `${pos}%` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-background text-xs font-semibold text-foreground shadow"
        style={{ left: `${pos}%` }}
      >
        ↔
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Reveal original vs processed"
        aria-valuetext={`${pos}% processed shown`}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
      <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-background/85 px-2 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-sm">
        Before
      </div>
      <div className="pointer-events-none absolute right-3 top-3 rounded-md bg-background/85 px-2 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-sm">
        After
      </div>
    </figure>
  );
}
