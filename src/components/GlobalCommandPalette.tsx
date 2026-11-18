// R11 | Global command palette mount. Lazily loads the palette on browser
// idle so the Cmd/Ctrl+K search works from every route, not just the home
// page. The Header dispatches a synthetic keydown when the search button is
// clicked, so mounting this once in the app shell wires up both the click
// affordance and the keyboard shortcut everywhere.
import { lazy, Suspense, useEffect, useState } from "react";

// The palette is optional: a failed chunk fetch (dev reload, flaky network,
// stale deploy) retries once, then renders nothing instead of crashing the app.
const Nothing = () => null;
const loadPalette = () => import("@/components/CommandPalette");
const CommandPalette = lazy(() =>
  loadPalette()
    .catch(() => new Promise<void>((r) => setTimeout(r, 1000)).then(loadPalette))
    .catch(() => ({ default: Nothing })),
);

const GlobalCommandPalette = () => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const idle = (window as unknown as {
      requestIdleCallback?: (cb: () => void) => number;
    }).requestIdleCallback;
    const handle = idle
      ? idle(() => setReady(true))
      : window.setTimeout(() => setReady(true), 800);
    return () => {
      const cancel = (window as unknown as {
        cancelIdleCallback?: (id: number) => void;
      }).cancelIdleCallback;
      if (cancel && idle) cancel(handle as number);
      else clearTimeout(handle as number);
    };
  }, []);

  if (!ready) return null;
  return (
    <Suspense fallback={null}>
      <CommandPalette />
    </Suspense>
  );
};

export default GlobalCommandPalette;
