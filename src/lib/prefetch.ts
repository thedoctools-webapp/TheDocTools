// Phase 7: idle-time prefetch for the most-used tool chunks.
// Fires only after the browser is idle and connection isn't save-data/2g.
// Non-blocking; safe to import from the landing page.
const PREFETCH_IMPORTS: Array<() => Promise<unknown>> = [
  () => import("@/tools/merge-pdf/Tool"),
  () => import("@/tools/compress-pdf/Tool"),
  () => import("@/tools/split-pdf/Tool"),
  () => import("@/tools/jpg-to-pdf/Tool"),
  () => import("@/tools/pdf-to-jpg/Tool"),
];

let prefetched = false;

export function prefetchPopularTools() {
  if (prefetched || typeof window === "undefined") return;
  prefetched = true;

  const conn = (navigator as any).connection;
  if (conn?.saveData) return;
  if (conn?.effectiveType && /(^| )(2g|slow-2g)( |$)/.test(conn.effectiveType)) return;

  const run = () => {
    for (const imp of PREFETCH_IMPORTS) {
      imp().catch(() => {
        /* prefetch is best-effort */
      });
    }
  };

  if ("requestIdleCallback" in window) {
    (window as any).requestIdleCallback(run, { timeout: 3000 });
  } else {
    setTimeout(run, 1500);
  }
}
