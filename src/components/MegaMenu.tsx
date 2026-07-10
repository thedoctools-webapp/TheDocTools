import { Link, useLocation } from "react-router-dom";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ArrowRight,
  FileText,
  Image as ImageIcon,
  Code,
  Zap,
  Repeat,
  Calculator,
  Sparkles,
  History,
  Search,
  Command,
  LucideIcon,
} from "lucide-react";
import { allTools, categories, filterCategories, type ToolDef } from "@/lib/toolCategories";
import { useRecentTools } from "@/hooks/useRecentTools";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";

interface CatRow {
  title: string;
  icon: LucideIcon;
  filter: string;
  accent: string;
}

const CATS: CatRow[] = [
  { title: "PDF Tools", icon: FileText, filter: "pdf", accent: "--role-document" },
  { title: "Image Tools", icon: ImageIcon, filter: "image", accent: "--role-image" },
  { title: "Developer", icon: Code, filter: "dev", accent: "--role-dev" },
  { title: "Generators", icon: Zap, filter: "productivity", accent: "--role-productivity" },
  { title: "Converters", icon: Repeat, filter: "convert", accent: "--role-data" },
  { title: "Calculators", icon: Calculator, filter: "productivity", accent: "--role-productivity" },
];

const toolsForFilter = (value: string): ToolDef[] => {
  const def = filterCategories.find((f) => f.value === value);
  if (!def?.match) return allTools.slice(0, 12);
  const labels = new Set(def.match);
  return categories.filter((c) => labels.has(c.label)).flatMap((c) => c.tools);
};

const MegaMenu = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const location = useLocation();
  const urlCat = new URLSearchParams(location.search).get("category");
  const initial = CATS.find((c) => c.filter === urlCat)?.filter ?? CATS[0].filter;
  const [active, setActive] = useState(initial);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const { recentHrefs } = useRecentTools();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (urlCat && CATS.some((c) => c.filter === urlCat)) setActive(urlCat);
  }, [urlCat]);

  useEffect(() => {
    if (open) {
      const id = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(id);
    }
    setQuery("");
  }, [open]);

  // Close on route change
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  const closeAndRestore = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeAndRestore();
        return;
      }
      // Roving arrow-key navigation across items inside the panel
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const panel = panelRef.current;
        if (!panel) return;
        const items = Array.from(
          panel.querySelectorAll<HTMLElement>("[data-mm-item]"),
        ).filter((el) => !el.hasAttribute("disabled"));
        if (items.length === 0) return;
        e.preventDefault();
        const idx = items.indexOf(document.activeElement as HTMLElement);
        const next =
          e.key === "ArrowDown"
            ? items[(idx + 1 + items.length) % items.length]
            : items[(idx - 1 + items.length) % items.length];
        next?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        panelRef.current &&
        !panelRef.current.contains(t) &&
        triggerRef.current &&
        !triggerRef.current.contains(t)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, closeAndRestore]);

  const cancelClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), 220);
  };

  const popular = useMemo(() => allTools.filter((t) => t.isPopular).slice(0, 5), []);
  const fresh = useMemo(() => allTools.filter((t) => t.isNew).slice(0, 5), []);
  const recent = useMemo(
    () =>
      (recentHrefs
        .map((h) => allTools.find((t) => t.href === h))
        .filter(Boolean) as ToolDef[]).slice(0, 5),
    [recentHrefs],
  );

  // Debounce search via useDeferredValue so typing stays snappy even with 380+ tools
  const deferredQuery = useDeferredValue(query);
  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return null;
    return allTools
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.includes(q)) ||
          t.description.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [deferredQuery]);

  const catTools = useMemo(() => toolsForFilter(active).slice(0, 10), [active]);

  const renderToolRow = (t: ToolDef, key?: string) => {
    const Icon = t.icon;
    return (
      <Link
        key={key ?? t.href}
        to={t.href}
        onClick={() => setOpen(false)}
        data-mm-item
        className="group/tool flex items-center gap-2.5 rounded-lg p-2 outline-none transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary ring-1 ring-primary/20 transition-colors group-hover/tool:bg-primary group-hover/tool:text-primary-foreground group-hover/tool:ring-primary">
          <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
        </span>
        <span className="truncate text-sm text-foreground">{t.title}</span>
        {t.isNew && (
          <span className="ml-auto rounded-full bg-primary/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary ring-1 ring-primary/30">
            New
          </span>
        )}
      </Link>
    );
  };

  return (
    <div className="relative" onMouseLeave={scheduleClose} onMouseEnter={cancelClose}>
      <button
        ref={triggerRef}
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => {
          cancelClose();
          setOpen(true);
        }}
        className={cn(
          "inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-sm font-medium transition-colors",
          open
            ? "bg-accent text-foreground"
            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
        )}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="mega-menu-panel"
      >
        Products
        <ChevronDown
          className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <>
          {/* Page scrim to isolate the panel from hero content */}
          <div
            className={cn(
              "fixed inset-0 top-16 z-[55] bg-background/60 backdrop-blur-sm",
              !reduceMotion && "animate-fade-in",
            )}
            aria-hidden="true"
            onMouseEnter={() => setOpen(false)}
          />

          <div
            id="mega-menu-panel"
            ref={panelRef}
            className={cn(
              "fixed left-1/2 top-16 z-[60] w-[min(1040px,calc(100vw-24px))] -translate-x-1/2",
              !reduceMotion && "animate-fade-in-up",
            )}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            role="dialog"
            aria-label="Products navigation"
            aria-modal="false"
          >
            <div className="overflow-hidden rounded-2xl border border-border bg-popover shadow-[0_24px_80px_-24px_rgba(0,0,0,0.65)] ring-1 ring-border/80">
              {/* aria-live for search result count updates */}
              <div className="sr-only" aria-live="polite">
                {filtered ? `${filtered.length} results for ${query}` : ""}
              </div>
              {/* Search bar */}
              <div className="flex items-center gap-2 border-b border-border/70 px-3.5 py-2.5">
                <Search className="h-4 w-4 text-foreground/60" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${allTools.length} tools...`}
                  aria-label="Search tools"
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-foreground/50 focus:outline-none"
                />
                <kbd className="hidden items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground/70 ring-1 ring-border sm:inline-flex">
                  <Command className="h-2.5 w-2.5" /> K
                </kbd>
              </div>

              {filtered ? (
                <div className="max-h-[60vh] overflow-y-auto p-2">
                  {filtered.length === 0 ? (
                    <div className="p-8 text-center text-sm text-foreground/70">
                      No tools match "{query}".
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
                      {filtered.map((t) => renderToolRow(t))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-[240px_1fr]">
                  {/* Category rail */}
                  <div className="border-r border-border/70 bg-muted/30 p-2">
                    {CATS.map((c) => {
                      const Icon = c.icon;
                      const isActive = c.filter === active;
                      return (
                        <button
                          key={c.title}
                          onMouseEnter={() => setActive(c.filter)}
                          onFocus={() => setActive(c.filter)}
                          data-mm-item
                          className={cn(
                            "relative flex w-full items-center gap-2.5 rounded-lg p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                            isActive
                              ? "bg-accent text-foreground"
                              : "text-foreground/70 hover:bg-accent/60 hover:text-foreground",
                          )}
                        >
                          {isActive && (
                            <span
                              aria-hidden
                              className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
                            />
                          )}
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-md ring-1"
                            style={{
                              background: `hsl(var(${c.accent}) / 0.22)`,
                              color: `hsl(var(${c.accent}))`,
                              // @ts-expect-error css var
                              "--tw-ring-color": `hsl(var(${c.accent}) / 0.35)`,
                            }}
                          >
                            <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                          </span>
                          <span className="text-sm font-medium">{c.title}</span>
                          <ChevronDown
                            className={cn(
                              "ml-auto h-3 w-3 -rotate-90 opacity-0 transition-opacity",
                              isActive && "opacity-70",
                            )}
                          />
                        </button>
                      );
                    })}

                    <div className="my-2 h-px bg-border/70" />
                    <Link
                      to="/#tools"
                      onClick={() => setOpen(false)}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary/10 p-2 text-sm font-semibold text-primary ring-1 ring-primary/25 transition-colors hover:bg-primary hover:text-primary-foreground hover:ring-primary"
                    >
                      Browse all {allTools.length}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {/* Content area */}
                  <div className="grid grid-cols-2 gap-x-4 p-3">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between px-2">
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-foreground/60">
                          {CATS.find((c) => c.filter === active)?.title}
                        </span>
                        <Link
                          to={`/?category=${active}#tools`}
                          onClick={() => setOpen(false)}
                          className="text-[11px] font-semibold text-primary hover:underline"
                        >
                          See all →
                        </Link>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {catTools.slice(0, 8).map((t) => renderToolRow(t))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-3">
                      <div>
                        <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-widest text-foreground/60">
                          <Sparkles className="h-3 w-3 text-primary" /> Popular
                        </div>
                        <div className="flex flex-col gap-0.5">
                          {popular.map((t) => renderToolRow(t, `p-${t.href}`))}
                        </div>
                      </div>

                      {recent.length > 0 ? (
                        <div>
                          <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-widest text-foreground/60">
                            <History className="h-3 w-3" /> Recent
                          </div>
                          <div className="flex flex-col gap-0.5">
                            {recent.slice(0, 3).map((t) => renderToolRow(t, `r-${t.href}`))}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-widest text-foreground/60">
                            <Zap className="h-3 w-3 text-primary" /> New
                          </div>
                          <div className="flex flex-col gap-0.5">
                            {fresh.slice(0, 3).map((t) => renderToolRow(t, `n-${t.href}`))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Footer strip */}
              <div className="flex items-center justify-between gap-3 border-t border-border/70 bg-muted/30 px-4 py-2.5 text-[11px] text-foreground/75">
                <span className="flex items-center gap-1.5">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  </span>
                  100% browser-based · No uploads
                </span>
                <div className="flex items-center gap-3">
                  <Link to="/pricing" onClick={() => setOpen(false)} className="hover:text-foreground">
                    Pricing
                  </Link>
                  <Link to="/docs" onClick={() => setOpen(false)} className="hover:text-foreground">
                    Docs
                  </Link>
                  <Link to="/changelog" onClick={() => setOpen(false)} className="hover:text-foreground">
                    Changelog
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default MegaMenu;
