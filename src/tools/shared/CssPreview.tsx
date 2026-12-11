import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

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

/** Checked [property, value] pairs from an engine as a React style ("-webkit-x-y" becomes "WebkitXY"). */
export function declStyle(declarations: ReadonlyArray<readonly [string, string]>): CSSProperties {
  const style: Record<string, string> = {};
  for (const [property, value] of declarations) style[property.replace(/^-webkit-/, "Webkit-").replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase())] = value;
  return style;
}

/**
 * A preview area for tools whose sample is more than one box. `make` calls the tool's engine; when a
 * setting cannot be read the engine's own explanation is shown in place of the sample.
 */
export function CssStage<T>({ make, label, className = "", children }: { make: () => T; label: string; className?: string; children: (value: T) => ReactNode }) {
  let made: { value: T } | null = null, problem = "";
  try { made = { value: make() }; } catch (error) { problem = error instanceof Error ? error.message : ""; }
  return (
    <div className={`rounded-md border border-border bg-muted p-4 ${className}`} role="group" aria-label={label}>
      {made ? children(made.value) : <p className="py-10 text-center text-sm text-muted-foreground">Preview paused. {problem}</p>}
    </div>
  );
}

export interface AnimatedMake { frames: Keyframe[]; timing: KeyframeAnimationOptions; style?: CSSProperties }

/**
 * A sample that moves only when Play is pressed. It uses the browser's animate() call with frames the
 * engine has checked, so no typed text is ever written into a style sheet.
 */
export function AnimatedSample({ make, label, sampleClassName = "h-16 w-16 rounded-lg bg-primary" }: { make: () => AnimatedMake; label: string; sampleClassName?: string }) {
  const sample = useRef<HTMLDivElement>(null), running = useRef<Animation | null>(null);
  const [playing, setPlaying] = useState(false);
  let made: AnimatedMake | null = null, problem = "";
  try { made = make(); } catch (error) { problem = error instanceof Error ? error.message : ""; }
  const key = made ? JSON.stringify(made) : "";
  const stop = () => { running.current?.cancel(); running.current = null; setPlaying(false); };
  // A changed setting ends the sample that is playing, so what moves always matches what is set.
  useEffect(() => stop, [key]);
  const play = () => {
    if (!made || !sample.current) return;
    running.current?.cancel();
    const animation = sample.current.animate(made.frames, made.timing);
    running.current = animation;
    setPlaying(true);
    animation.finished.then(() => { if (running.current === animation) setPlaying(false); }).catch(() => undefined);
  };
  return (
    <div className="space-y-3 rounded-md border border-border bg-muted p-4" role="group" aria-label={label}>
      <div className="flex min-h-52 items-center justify-center overflow-hidden">
        {made ? <div ref={sample} className={sampleClassName} style={made.style} /> : <p className="text-center text-sm text-muted-foreground">Preview paused. {problem}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" className="min-h-11" disabled={!made} onClick={play}><Play className="h-4 w-4" aria-hidden="true" /> {playing ? "Play again" : "Play"}</Button>
        <Button type="button" size="sm" variant="ghost" className="min-h-11" disabled={!playing} onClick={stop}><Square className="h-4 w-4" aria-hidden="true" /> Stop</Button>
      </div>
    </div>
  );
}
