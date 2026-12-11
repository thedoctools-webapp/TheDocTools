// /workspace | Canvas v0.1
// Tabbed, local-first document workspace. Drop files, switch tabs, act on them.
// Everything lives in IndexedDB. Nothing leaves the browser.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Plus, X, Upload, FileText, Image as ImageIcon, Type, Table2, File, Trash2, Wrench } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  hydrate, useCanvas, openFiles, closeDoc, commitClose, restoreDoc, activate, clearAll,
} from "@/workspace/canvasStore";
import type { DocKind, CanvasDoc } from "@/workspace/canvasStore";
import { actionsFor } from "@/workspace/toolRail";
import DocPreview from "@/workspace/DocPreview";

const KIND_ICON: Record<DocKind, typeof File> = {
  pdf: FileText, image: ImageIcon, text: Type, spreadsheet: Table2, unknown: File,
};

function formatSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 ** 2).toFixed(1)} MB`;
}

export default function Workspace() {
  const { tabs, activeId, hydrated } = useCanvas();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const prevActive = useRef<string | null>(null);

  useEffect(() => { hydrate(); }, []);

  // Signature moment: when a newly opened doc becomes active, pulse the tab once.
  useEffect(() => {
    if (activeId && activeId !== prevActive.current) {
      if (prevActive.current !== null) {
        setPulseId(activeId);
        const t = setTimeout(() => setPulseId(null), 620);
        prevActive.current = activeId;
        return () => clearTimeout(t);
      }
      prevActive.current = activeId;
    }
  }, [activeId]);

  const active = tabs.find((t) => t.id === activeId) ?? null;

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) openFiles(e.dataTransfer.files);
  };

  const canonical = typeof window !== "undefined" ? `${window.location.origin}/workspace` : "/workspace";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Workspace | DocTools Canvas</title>
        <meta name="description" content="A local-first, tabbed document workspace. Drop PDFs, images, text, and spreadsheets; act on them with tools. Nothing leaves your browser." />
        <link rel="canonical" href={canonical} />
        <meta name="robots" content="noindex" />
      </Helmet>
      <Header />
      <main
        id="main"
        className="flex-1 flex flex-col"
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {/* Tab bar */}
        <div className="border-b bg-card/50 backdrop-blur">
          <div className="flex items-center gap-1 px-3 py-2 overflow-x-auto snap-x snap-mandatory scrollbar-none [-webkit-overflow-scrolling:touch]">
            {tabs.map((t) => {
              const Icon = KIND_ICON[t.kind];
              const isActive = t.id === activeId;
              return (
                <div
                  key={t.id}
                  className={cn(
                    "group flex h-8 items-center gap-2 rounded-lg border px-3 text-[13px] cursor-pointer transition-[background-color,border-color,box-shadow] duration-150 [transition-timing-function:cubic-bezier(0.32,0.72,0,1)] max-w-[220px] snap-start shrink-0 animate-in fade-in slide-in-from-right-1 motion-reduce:animate-none",
                    isActive
                      ? "bg-background border-border shadow-xs text-foreground"
                      : "bg-transparent border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    pulseId === t.id && "animate-tab-settle motion-reduce:animate-none",
                  )}
                  onClick={() => activate(t.id)}
                  role="tab"
                  aria-selected={isActive}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t.name}</span>
                  <button
                    aria-label={`Close ${t.name}`}
                    onClick={async (e) => {
                      e.stopPropagation();
                      const { doc, index } = await closeDoc(t.id);
                      if (!doc) return;
                      const commitTimer = window.setTimeout(() => { commitClose(doc.id); }, 30000);
                      toast(`Closed "${doc.name}"`, {
                        duration: 8000,
                        action: {
                          label: "Undo",
                          onClick: () => {
                            window.clearTimeout(commitTimer);
                            restoreDoc(doc, index);
                          },
                        },
                      });
                    }}
                    className="ml-0.5 grid h-5 w-5 place-items-center rounded-md opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition-opacity"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
            <Button
              variant="ghost"
              size="sm"
              className="gap-1"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Open new document"
            >
              <Plus className="h-4 w-4" /> Open
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="sr-only"
              onChange={(e) => e.target.files && openFiles(e.target.files)}
            />
            {tabs.length > 0 && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="ml-auto text-muted-foreground gap-1">
                    <Trash2 className="h-4 w-4" /> Clear all
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Close all {tabs.length} document{tabs.length === 1 ? "" : "s"}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This clears every open tab and removes the stored file blobs from your browser. This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={async () => {
                        await clearAll();
                        toast.success("Canvas cleared");
                      }}
                    >
                      Clear all
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 flex min-h-0 pb-[env(safe-area-inset-bottom)]">
          {/* Doc preview */}
          <section className="flex-1 min-w-0 p-4">
            {!hydrated ? (
              <div className="h-full w-full rounded-xl border bg-muted/20 animate-pulse" />
            ) : active ? (
              <DocPreview doc={active} />
            ) : (
              <EmptyState onPick={() => fileInputRef.current?.click()} dragging={dragging} />
            )}
          </section>

          {/* Tool rail | desktop */}
          <aside className="w-72 shrink-0 border-l bg-card/30 p-4 hidden lg:block overflow-y-auto">
            <ToolRailBody active={active} />
          </aside>
        </div>

        {/* Tool rail | mobile trigger */}
        {active && (
          <div className="lg:hidden fixed z-40 right-4 bottom-4 pb-[env(safe-area-inset-bottom)]">
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  size="lg"
                  className="h-12 rounded-full shadow-lg gap-2 pl-4 pr-5"
                  aria-label={`Open tools for ${active.name}`}
                >
                  <Wrench className="h-4 w-4" /> Tools
                </Button>
              </SheetTrigger>
              <SheetContent
                side="bottom"
                className="rounded-t-2xl max-h-[75dvh] overflow-y-auto pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
              >
                <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/30" aria-hidden="true" />
                <ToolRailBody active={active} />
              </SheetContent>
            </Sheet>
          </div>
        )}

        {dragging && (
          <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-primary/10 backdrop-blur-sm">
            <div className="rounded-xl border border-dashed border-primary bg-background/90 px-8 py-6 text-center shadow-xl">
              <Upload className="mx-auto h-8 w-8 text-primary mb-2" aria-hidden="true" />
              <p className="font-medium">Drop to open in Canvas</p>
              <p className="text-xs text-muted-foreground">Files stay local. Nothing uploads.</p>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

function ToolRailBody({ active }: { active: CanvasDoc | null }) {
  return (
    <>
      <div className="mb-3">
        <h2 className="text-sm font-semibold">Tools</h2>
        <p className="text-xs text-muted-foreground">
          {active ? `Actions available for ${active.kind}` : "Open a document to see actions"}
        </p>
      </div>
      {active ? (
        <div className="grid grid-cols-1 gap-1.5">
          {actionsFor(active.kind).map((a) => (
            <Link
              key={a.href}
              to={a.href}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-transparent bg-muted/30 hover:bg-muted/60 hover:border-primary/30 px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <a.icon className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{a.label}</span>
            </Link>
          ))}
          {actionsFor(active.kind).length === 0 && (
            <p className="text-xs text-muted-foreground">
              No specialized tools yet for this file type. <Link to="/tools" className="underline">Browse all tools</Link>.
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Drag a file anywhere, or click Open.</p>
      )}

      {active && (
        <div className="mt-6 pt-4 border-t text-xs text-muted-foreground space-y-1">
          <div><span className="text-foreground">Name</span> · {active.name}</div>
          <div><span className="text-foreground">Type</span> · {active.mime || "unknown"}</div>
          <div><span className="text-foreground">Size</span> · {formatSize(active.size)}</div>
          <div className="pt-2 text-[11px]">Stored locally in your browser. Never uploaded.</div>
        </div>
      )}
    </>
  );
}


function EmptyState({ onPick, dragging }: { onPick: () => void; dragging: boolean }) {
  return (
    <div
      className={cn(
        "h-full w-full rounded-xl border border-dashed flex flex-col items-center justify-center text-center p-8 transition-[background-color,border-color] duration-200 [transition-timing-function:cubic-bezier(0.32,0.72,0,1)]",
        dragging ? "border-primary bg-primary/5" : "border-border bg-muted/20",
      )}
    >
      <div className="mb-5 grid h-14 w-14 place-items-center rounded-full bg-primary/10">
        <Upload className="h-6 w-6 text-primary" aria-hidden="true" />
      </div>
      <h1 className="font-display text-xl font-semibold mb-1 tracking-tight">Your Canvas is empty</h1>
      <p className="text-sm text-muted-foreground max-w-md mb-5 leading-relaxed">
        Drop PDFs, images, text, or spreadsheets to open them in tabs. Files persist locally so you can close the tab and pick up where you left off. Nothing ever leaves your browser.
      </p>
      <Button onClick={onPick} size="lg" className="gap-2">
        <Plus className="h-4 w-4" /> Open a file
      </Button>
      <div className="mt-6 flex items-center gap-3 text-xs text-muted-foreground">
        <span>Local-first</span>
        <span aria-hidden="true" className="h-0.5 w-0.5 rounded-full bg-muted-foreground/60" />
        <span>No upload</span>
        <span aria-hidden="true" className="h-0.5 w-0.5 rounded-full bg-muted-foreground/60" />
        <span>Runs in your browser</span>
      </div>
    </div>
  );
}

