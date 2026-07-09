import { useEffect, useState } from "react";
import { AlertTriangle, X, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDiagnostics, subscribeDiagnostics, clearDiagnostics, type DiagnosticEvent } from "@/lib/diagnostics";
import { toast } from "sonner";

const DiagnosticsOverlay = () => {
  const [events, setEvents] = useState<DiagnosticEvent[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setEvents(getDiagnostics());
    return subscribeDiagnostics(() => setEvents(getDiagnostics()));
  }, []);

  if (events.length === 0) return null;

  // Clipboard API is blocked by the Permissions-Policy in embedded previews
  // (iframes) | fall back to a hidden textarea + execCommand so the button
  // never throws NotAllowedError.
  const copy = async () => {
    const text = JSON.stringify(events, null, 2);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("clipboard-unavailable");
      }
      toast.success("Diagnostics copied");
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        toast.success("Diagnostics copied");
      } catch {
        toast.error("Copy blocked | select and copy manually");
      }
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={`${events.length} runtime issue${events.length === 1 ? "" : "s"}`}
        className="fixed bottom-4 right-4 z-[100] flex items-center gap-1.5 rounded-full bg-destructive px-3 py-2 text-xs font-medium text-destructive-foreground shadow-lg hover:opacity-90"
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        {events.length}
      </button>
      {open && (
        <div className="fixed bottom-16 right-4 z-[100] w-[min(28rem,calc(100vw-2rem))] max-h-[70vh] overflow-hidden rounded-lg border bg-background shadow-2xl">
          <div className="flex items-center justify-between border-b p-3">
            <div className="text-sm font-semibold">Runtime diagnostics</div>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={copy} title="Copy">
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { clearDiagnostics(); setOpen(false); }} title="Dismiss all">
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <div className="max-h-[60vh] overflow-y-auto p-2 text-xs">
            {events.map((e) => (
              <div key={e.id} className="mb-2 rounded border bg-muted/30 p-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-destructive">
                    {e.kind}{e.status ? ` ${e.status}` : ""}
                  </span>
                  <span className="text-muted-foreground text-[10px]">
                    {new Date(e.at).toLocaleTimeString()}
                  </span>
                </div>
                <div className="mt-1 break-words font-mono">{e.message}</div>
                {e.url && <div className="mt-0.5 truncate text-muted-foreground">{e.url}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

export default DiagnosticsOverlay;
