import { Link, useLocation } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { cn } from "@/lib/utils";

interface CatRow {
  title: string;
  icon: LucideIcon;
  filter: string;
  accent: string; // hsl var name
}

const CATS: CatRow[] = [
  { title: "PDF Tools", icon: FileText, filter: "pdf", accent: "--role-document" },
  { title: "Image Tools", icon: ImageIcon, filter: "image", accent: "--role-image" },
  { title: "Developer", icon: Code, filter: "dev", accent: "--role-code" },
  { title: "Generators", icon: Zap, filter: "productivity", accent: "--role-utility" },
  { title: "Converters", icon: Repeat, filter: "convert", accent: "--role-convert" },
  { title: "Calculators", icon: Calculator, filter: "productivity", accent: "--role-utility" },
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
  const { recentHrefs } = useRecentTools();

  useEffect(() => {
    if (urlCat && CATS.some((c) => c.filter === urlCat)) setActive(urlCat);
  }, [urlCat]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 60);
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const cancelClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), 200);
  };

  const popular = useMemo(
    () => allTools.filter((t) => t.isPopular).slice(0, 5),
    [],
  );
  const fresh = useMemo(() => allTools.filter((t) => t.isNew).slice(0, 5), []);
  const recent = useMemo(
    () => recentHrefs.map((h) => allTools.find((t) => t.href === h)).filter(Boolean).slice(0, 5) as ToolDef[],
    [recentHrefs],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return allTools
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.includes(q)) ||
          t.description.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [query]);

  const catTools = useMemo(() => toolsForFilter(active).slice(0, 10), [active]);

  const renderToolRow = (t: ToolDef, key?: string) => {
    const Icon = t.icon;
    return (
      <Link
        key={key ?? t.href}
        to={t.href}
        onClick={() => setOpen(false)}
        className="group/tool flex items-center gap-2.5 rounded-lg p-2 transition-colors hover:bg-accent"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary transition-colors group-hover/tool:bg-primary group-hover/tool:text-primary-foreground">
          <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
        </span>
        <span className="truncate text-sm text-foreground">{t.title}</span>
        {t.isNew && (
          <span className="ml-auto rounded-full bg-primary/12 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary">
            New
          </span>
        )}
      </Link>
    );
  };

  return (
    <div className="relative" onMouseLeave={scheduleClose} onMouseEnter={cancelClose}>
      <button
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => {
          cancelClose();
          setOpen(true);
        }}
        className={cn(
          "inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-sm font-medium transition-colors",
          open ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
        )}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        Products
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div
          className="absolute left-1/2 top-full z-50 w-[min(920px,calc(100vw-32px))] -translate-x-1/2 animate-fade-in-up pt-2"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          role="menu"
        >
          <div className="overflow-hidden rounded-2xl border border-border/70 bg-popover/95 shadow-[0_20px_60px_-20px_hsl(var(--foreground)/0.35),0_0_0_1px_hsl(var(--border)/0.4)] backdrop-blur-xl">
            {/* Search bar */}
            <div className="flex items-center gap-2 border-b border-border/60 px-3.5 py-2.5">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${allTools.length} tools…`}
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <kbd className="hidden items-center gap-1 rounded border border-border/60 bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-flex">
                <Command className="h-2.5 w-2.5" /> K
              </kbd>
            </div>

            {filtered ? (
              <div className="max-h-[60vh] overflow-y-auto p-2">
                {filtered.length === 0 ? (
                  <div className="p-8 text-center text-sm text-muted-foreground">
                    No tools match “{query}”.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
                    {filtered.map((t) => renderToolRow(t))}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-[220px_1fr]">
                {/* Category rail */}
                <div className="border-r border-border/60 bg-muted/20 p-2">
                  {CATS.map((c) => {
                    const Icon = c.icon;
                    const isActive = c.filter === active;
                    return (
                      <button
                        key={c.title}
                        onMouseEnter={() => setActive(c.filter)}
                        onFocus={() => setActive(c.filter)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors",
                          isActive
                            ? "bg-accent text-foreground"
                            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                        )}
                      >
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-md"
                          style={{
                            background: `hsl(var(${c.accent})/0.14)`,
                            color: `hsl(var(${c.accent}))`,
                          }}
                        >
                          <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                        </span>
                        <span className="text-sm font-medium">{c.title}</span>
                        <ChevronDown
                          className={cn(
                            "ml-auto h-3 w-3 -rotate-90 opacity-0 transition-opacity",
                            isActive && "opacity-60",
                          )}
                        />
                      </button>
                    );
                  })}

                  <div className="my-2 h-px bg-border/60" />
                  <Link
                    to="/#tools"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg p-2 text-left text-sm font-medium text-primary hover:bg-primary/10"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                    Browse all {allTools.length}
                  </Link>
                </div>

                {/* Content area */}
                <div className="grid grid-cols-2 gap-x-4 p-3">
                  {/* Column A — active category */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                        {CATS.find((c) => c.filter === active)?.title}
                      </span>
                      <Link
                        to={`/?category=${active}#tools`}
                        onClick={() => setOpen(false)}
                        className="text-[11px] font-medium text-primary hover:underline"
                      >
                        See all →
                      </Link>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {catTools.slice(0, 8).map((t) => renderToolRow(t))}
                    </div>
                  </div>

                  {/* Column B — Popular / Recent / New */}
                  <div className="flex flex-col gap-3">
                    <div>
                      <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                        <Sparkles className="h-3 w-3 text-primary" /> Popular
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {popular.map((t) => renderToolRow(t, `p-${t.href}`))}
                      </div>
                    </div>

                    {recent.length > 0 ? (
                      <div>
                        <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                          <History className="h-3 w-3" /> Recent
                        </div>
                        <div className="flex flex-col gap-0.5">
                          {recent.slice(0, 3).map((t) => renderToolRow(t, `r-${t.href}`))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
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
            <div className="flex items-center justify-between gap-3 border-t border-border/60 bg-muted/20 px-4 py-2.5 text-[11px] text-muted-foreground">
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
      )}
    </div>
  );
};

export default MegaMenu;
