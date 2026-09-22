// Functional home-page workspace bay. Replaces the old decorative CanvasTeaser:
// the tabs really switch file kind, the drop zone really accepts files (stored
// locally via the Canvas store, nothing uploaded), and each action is a button
// that opens the matching tool with the file already in the workspace.
import { useCallback, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Upload, FileText, Image as ImageIcon, Type, Table2, ArrowRight, ShieldCheck, X, Loader2,
} from "lucide-react";
import type { DocKind } from "@/workspace/canvasStore";
import { openFiles, type CanvasDoc } from "@/workspace/canvasStore";
import { actionsFor } from "@/workspace/toolRail";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

const MAX_BYTES = 100 * 1024 * 1024; // 100 MB | browser memory guard

const TABS: { kind: DocKind; label: string; icon: typeof FileText; accept: string }[] = [
  { kind: "pdf", label: "PDFs", icon: FileText, accept: "application/pdf,.pdf" },
  { kind: "image", label: "Images", icon: ImageIcon, accept: "image/*" },
  { kind: "text", label: "Text", icon: Type, accept: "text/*,.txt,.md,.json,.log" },
  { kind: "spreadsheet", label: "Sheets", icon: Table2, accept: ".csv,.xls,.xlsx" },
];

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const CanvasBay = () => {
  const navigate = useNavigate();
  const [kind, setKind] = useState<DocKind>("pdf");
  const [doc, setDoc] = useState<CanvasDoc | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const tab = useMemo(() => TABS.find((t) => t.kind === kind) ?? TABS[0], [kind]);
  const actions = useMemo(() => actionsFor(doc?.kind ?? kind).slice(0, 4), [doc, kind]);

  const accept = useCallback(
    async (fileList: FileList | File[] | null) => {
      const file = fileList?.[0];
      if (!file) return;
      if (file.size > MAX_BYTES) {
        toast({
          title: "File too large",
          description: `${file.name} is ${formatSize(file.size)}. Keep it under 100 MB so it stays fast in your browser.`,
          variant: "destructive",
        });
        return;
      }
      setBusy(true);
      try {
        const [added] = await openFiles([file]);
        if (!added) return;
        setDoc(added);
        if (added.kind !== "unknown") setKind(added.kind);
      } catch {
        toast({
          title: "Could not open that file",
          description: "Try a different file, or open the full Canvas workspace.",
          variant: "destructive",
        });
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void accept(e.dataTransfer.files);
  };

  return (
    <section className="border-y border-border/60 bg-background py-14 sm:py-20">
      <div className="container">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
          <div>
            <div className="steel-chip mb-4 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-success" />
              <span className="text-foreground">New</span>
              <span>| Canvas workspace</span>
            </div>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Your documents, tabbed and always ready.
            </h2>
            <p className="mt-4 text-muted-foreground sm:text-lg">
              Drop a PDF, image, text file or spreadsheet right here. It opens in a tab that
              persists across visits, and the matching tools appear beside it. Nothing uploads. Ever.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/workspace"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <Upload className="h-4 w-4" /> Open Canvas
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                Files stay in your browser
              </span>
            </div>
          </div>

          <div className="steel-bay p-4">
            <div
              className="flex flex-wrap items-center gap-1.5 border-b border-border/50 pb-3"
              role="tablist"
              aria-label="File type"
            >
              {TABS.map((t) => {
                const active = t.kind === kind;
                return (
                  <button
                    key={t.kind}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setKind(t.kind)}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3.5 py-1 text-xs transition-colors sm:min-h-9 sm:px-2.5",
                      active
                        ? "border-ring/60 bg-muted text-foreground"
                        : "border-transparent bg-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                    )}
                  >
                    <t.icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <input
                  ref={inputRef}
                  type="file"
                  aria-label={`Choose a ${tab.label} file`}
                  accept={tab.accept}
                  className="sr-only"
                  onChange={(e) => void accept(e.target.files)}
                />
                {doc ? (
                  <div className="steel-bay-inset flex min-h-[180px] flex-col justify-between rounded-xl p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{doc.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatSize(doc.size)} | {doc.kind} | saved in this browser only
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDoc(null)}
                        aria-label="Remove file"
                        className="flex h-11 w-11 items-center justify-center rounded-lg sm:h-8 sm:w-8 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/workspace")}
                      className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border/70 bg-card px-3 text-xs font-medium text-foreground hover:border-ring/70"
                    >
                      Open in Canvas <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                    className={cn(
                      "flex min-h-[180px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition-colors",
                      dragging
                        ? "border-ring bg-muted/60"
                        : "border-border/70 bg-background hover:border-ring/60 hover:bg-muted/30",
                    )}
                  >
                    {busy ? (
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    ) : (
                      <Upload className="h-6 w-6 text-muted-foreground" />
                    )}
                    <p className="mt-2 text-xs text-muted-foreground">
                      {busy ? "Opening file..." : `Drop a ${tab.label.toLowerCase()} file, or click to choose`}
                    </p>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {actions.map((a) => (
                  <button
                    key={a.href}
                    type="button"
                    onClick={() => navigate(a.href)}
                    className={cn(
                      "flex w-full min-h-11 items-center gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-1.5 text-left text-xs text-foreground transition-colors",
                      "hover:border-ring/70 hover:bg-muted",
                    )}
                  >
                    <a.icon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{a.label}</span>
                  </button>
                ))}
                <Link
                  to="/tools"
                  className="flex min-h-8 items-center px-2.5 pt-1 text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                  All tools
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CanvasBay;
