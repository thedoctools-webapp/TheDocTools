import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Lock, Search, ShieldCheck } from "lucide-react";
import { allTools, categories, filterCategories } from "@/lib/toolCategories";
import { cn } from "@/lib/utils";
import { useToolCount } from "@/hooks/useToolCount";

const quickTags = ["Merge PDF", "Compress Image", "JSON Formatter", "QR Code", "Word to PDF", "Remove Background"];

const categoryChips: { label: string; filter: string }[] = [
  { label: "PDF Tools", filter: "pdf" },
  { label: "Image Tools", filter: "image" },
  { label: "Developer Tools", filter: "dev" },
  { label: "Converters", filter: "convert" },
  { label: "Generators", filter: "productivity" },
];

const countFor = (filterValue: string) => {
  const def = filterCategories.find((f) => f.value === filterValue);
  if (!def?.match) return allTools.length;
  const labels = new Set(def.match);
  return categories.filter((c) => labels.has(c.label)).flatMap((c) => c.tools).length;
};

interface Props {
  onFilterChange?: (filter: string) => void;
}

const SteelBento = ({ onFilterChange }: Props) => {
  // Live count from the catalogue table | never a hardcoded figure.
  const toolCount = useToolCount(allTools.length);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const results = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return [];
    return allTools
      .filter((t) => t.title.toLowerCase().includes(q) || t.tags.some((tag) => tag.includes(q)))
      .slice(0, 6);
  }, [query]);

  const popular = useMemo(() => allTools.filter((t) => t.isPopular).slice(0, 6), []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIdx((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && idx >= 0 && results[idx]) {
      navigate(results[idx].href);
      setOpen(false);
      setQuery("");
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const reveal = (delay: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: "-60px" },
          transition: { duration: 0.4, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  const handleCategory = (filter: string) => {
    onFilterChange?.(filter);
    document.getElementById("tools")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <section className="px-4 py-12 md:px-8 md:py-16">
      <div className="mx-auto grid w-full max-w-7xl auto-rows-min grid-cols-1 gap-6 md:grid-cols-12">
        {/* Hero bay */}
        <motion.div
          {...reveal(0)}
          className="steel-bay relative flex flex-col justify-between overflow-hidden p-8 md:col-span-8 md:row-span-2 md:p-10"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: "var(--gradient-steel-glow)" }}
          />
          <div className="relative z-10">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/50 bg-background/50 px-3 py-1">
              <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                All systems private
              </span>
            </div>
            <h1 className="font-display text-4xl font-bold leading-tight text-foreground md:text-6xl">
              {toolCount}+ <span className="text-primary">private</span> tools. One spot.
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">
              Browser-based utilities for PDFs, images and code. Files never leave your device.
            </p>
          </div>

          <div ref={boxRef} className="relative z-10 mt-10 w-full max-w-lg">
            <div className="relative">
              <Search aria-hidden className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
              <input
                type="text"
                aria-label="Search tools"
                placeholder="Search for PDF, image, dev tools..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                  setIdx(-1);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={handleKeyDown}
                className="w-full rounded-2xl border border-border/40 bg-background/60 py-4 pl-12 pr-24 text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center rounded-lg border border-border bg-card px-2 py-1 text-xs font-semibold text-muted-foreground sm:inline-flex">
                Ctrl K
              </kbd>
            </div>

            {open && results.length > 0 && (
              <div className="steel-bay steel-bay-inset absolute left-0 right-0 top-full z-50 mt-2 rounded-2xl p-2 text-left">
                {results.map((tool, i) => {
                  const Icon = tool.icon;
                  return (
                    <Link
                      key={tool.href}
                      to={tool.href}
                      onClick={() => {
                        setOpen(false);
                        setQuery("");
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
                        i === idx ? "bg-muted/60" : "hover:bg-muted/40"
                      )}
                    >
                      <Icon aria-hidden className="h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">{tool.title}</div>
                        <div className="truncate text-xs text-muted-foreground">{tool.description}</div>
                      </div>
                      <ArrowRight aria-hidden className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </Link>
                  );
                })}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {quickTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    setQuery(tag);
                    setOpen(true);
                    setIdx(-1);
                  }}
                  className="steel-chip min-h-[40px] px-3 py-2 text-xs font-medium sm:min-h-0 sm:py-1.5"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Stats bay */}
        <motion.div
          {...reveal(0.05)}
          className="steel-bay flex flex-col items-center justify-center p-8 text-center md:col-span-4"
        >
          <div className="font-display text-5xl font-bold text-foreground">{toolCount}+</div>
          <div className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">Tools available</div>
          <div className="mt-6 h-px w-full bg-border/40" />
          <div className="mt-6 font-display text-3xl font-bold text-foreground">0</div>
          <div className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">Files uploaded</div>
        </motion.div>

        {/* Trust bay */}
        <motion.div
          {...reveal(0.1)}
          className="steel-bay steel-bay-inset flex flex-col justify-between gap-6 p-8 md:col-span-4"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/30 text-muted-foreground">
            <Lock aria-hidden className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-foreground">Client-side only</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              We never see your data. Every tool runs locally in your browser | no upload, no signup, no watermark.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck aria-hidden className="h-4 w-4" /> Trusted by 50,000+ professionals
          </div>
        </motion.div>

        {/* Popular tools bay */}
        <motion.div {...reveal(0.15)} className="steel-bay flex flex-col p-8 md:col-span-6">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-foreground">Popular today</h2>
            <Link to="/tools" className="inline-flex min-h-[44px] items-center px-2 text-xs uppercase tracking-wide text-muted-foreground hover:text-foreground">
              View all
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {popular.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.href}
                  to={tool.href}
                  className="steel-bay steel-bay-interactive group flex items-center gap-3 rounded-2xl p-4"
                  style={{ boxShadow: "none" }}
                >
                  <Icon aria-hidden className="h-4 w-4 shrink-0 text-primary" />
                  <span className="truncate text-sm text-muted-foreground transition-colors group-hover:text-foreground">
                    {tool.title}
                  </span>
                </Link>
              );
            })}
          </div>
        </motion.div>

        {/* Categories bay */}
        <motion.div
          {...reveal(0.2)}
          className="steel-bay group relative flex flex-col overflow-hidden p-8 md:col-span-6"
        >
          <div className="relative z-10">
            <h2 className="mb-6 font-display text-lg font-bold text-foreground">Browse categories</h2>
            <div className="flex flex-wrap gap-2">
              {categoryChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => handleCategory(chip.filter)}
                  className="steel-chip px-4 py-2 text-sm"
                >
                  {chip.label}
                  <span className="ml-2 text-xs">{countFor(chip.filter)}</span>
                </button>
              ))}
            </div>
            <Link
              to="/tools"
              className="mt-8 inline-flex min-h-[44px] items-center gap-2 font-display text-sm font-bold uppercase tracking-wide text-foreground"
            >
              Browse all tools
              <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default SteelBento;
