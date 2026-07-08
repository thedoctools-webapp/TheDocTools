// In-memory ring buffer for runtime diagnostic events.
// Captures JS errors, unhandled rejections, and non-2xx fetch responses.
export type DiagnosticEvent = {
  id: string;
  at: number;
  kind: "error" | "rejection" | "http";
  message: string;
  url?: string;
  status?: number;
};

const MAX = 50;
const buffer: DiagnosticEvent[] = [];
const listeners = new Set<() => void>();

function push(ev: Omit<DiagnosticEvent, "id" | "at">) {
  buffer.unshift({ ...ev, id: crypto.randomUUID(), at: Date.now() });
  if (buffer.length > MAX) buffer.length = MAX;
  listeners.forEach((l) => l());
}

export function getDiagnostics(): DiagnosticEvent[] {
  return [...buffer];
}

export function clearDiagnostics() {
  buffer.length = 0;
  listeners.forEach((l) => l());
}

export function subscribeDiagnostics(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

let installed = false;
export function installDiagnostics() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener("error", (e) => {
    push({ kind: "error", message: e.message || "Script error" });
  });
  window.addEventListener("unhandledrejection", (e) => {
    const reason = (e as PromiseRejectionEvent).reason;
    push({
      kind: "rejection",
      message: typeof reason === "string" ? reason : reason?.message || "Unhandled rejection",
    });
  });

  const origFetch = window.fetch.bind(window);
  window.fetch = async (...args: Parameters<typeof fetch>) => {
    try {
      const res = await origFetch(...args);
      if (!res.ok && res.status !== 401) {
        const url = typeof args[0] === "string" ? args[0] : (args[0] as Request).url;
        push({ kind: "http", message: res.statusText || `HTTP ${res.status}`, url, status: res.status });
      }
      return res;
    } catch (err) {
      const url = typeof args[0] === "string" ? args[0] : (args[0] as Request).url;
      const msg = err instanceof Error ? err.message : "Network error";
      if (!/aborted/i.test(msg)) push({ kind: "http", message: msg, url });
      throw err;
    }
  };
}
