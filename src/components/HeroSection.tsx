import { motion, AnimatePresence } from "framer-motion";
import { Search, ArrowRight, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState, useMemo, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { allTools } from "@/lib/toolCategories";
import { cn } from "@/lib/utils";

const quickTags = ["Merge PDF", "Compress Image", "JSON Formatter", "QR Code", "Word to PDF", "Remove Background"];
const rotatingWords = ["work", "build", "create", "ship"];

const HeroSection = () => {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(-1);
  const [wordIdx, setWordIdx] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase().trim();
    return allTools
      .filter((t) => t.title.toLowerCase().includes(q) || t.tags.some((tag) => tag.includes(q)))
      .slice(0, 6);
  }, [query]);

  useEffect(() => {
    const interval = setInterval(() => setWordIdx((i) => (i + 1) % rotatingWords.length), 2400);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter" && idx >= 0 && results[idx]) { navigate(results[idx].href); setOpen(false); setQuery(""); }
    else if (e.key === "Escape") setOpen(false);
  };

  const handleTagClick = (tag: string) => { setQuery(tag); setOpen(true); setIdx(-1); };

  return (
    <section className="relative overflow-hidden py-20 md:py-28">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-[480px] w-[820px] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute left-1/4 top-1/2 h-[260px] w-[260px] rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="container">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto flex max-w-3xl flex-col items-center text-center"
        >
          <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border bg-card/80 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
            <Sparkles className="h-3 w-3 text-primary" />
            <span className="text-foreground">{allTools.length}+ tools</span>
            <span aria-hidden>|</span>
            <span>100% browser-based</span>
          </div>

          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl leading-[1.1]">
            Do PDF, image and dev work{" "}
            <span className="relative inline-block text-primary">
              in your browser
            </span>
            <br className="hidden sm:block" />
            <span className="text-muted-foreground text-3xl sm:text-4xl md:text-5xl font-semibold">
              no upload. no signup. no watermark.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
            {allTools.length}+ private, browser-based tools. Files never leave your device |{" "}
            <AnimatePresence mode="wait">
              <motion.span
                key={rotatingWords[wordIdx]}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
                className="inline-block font-medium text-foreground"
              >
                {rotatingWords[wordIdx]}
              </motion.span>
            </AnimatePresence>{" "}
            faster.
          </p>


          <div ref={ref} className="relative mt-8 w-full max-w-2xl">
            <div className="relative">
              <Search className="absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search 350+ tools | try Merge PDF, JSON Formatter..."
                value={query}
                onChange={(e) => { setQuery(e.target.value); setOpen(true); setIdx(-1); }}
                onFocus={() => setOpen(true)}
                onKeyDown={handleKeyDown}
                className="h-14 rounded-2xl border-border bg-card pl-14 pr-20 text-base shadow-sm focus:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 focus-visible:ring-offset-0 transition-all"
              />
              <kbd className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 items-center gap-1 rounded-md border bg-muted px-2 py-1 text-[10px] font-medium text-muted-foreground sm:inline-flex">
                <span aria-hidden>⌘</span>K
              </kbd>
            </div>
            {open && results.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-50 mt-2 rounded-xl border bg-popover p-2 text-left shadow-xl animate-fade-in-up">
                {results.map((tool, i) => {
                  const Icon = tool.icon;
                  const cssVar = `--${tool.colorClass.replace("bg-", "")}`;
                  return (
                    <Link
                      key={tool.href}
                      to={tool.href}
                      onClick={() => { setOpen(false); setQuery(""); }}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors",
                        i === idx ? "bg-accent" : "hover:bg-accent/50"
                      )}
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: `hsl(var(${cssVar}) / 0.12)` }}>
                        <Icon className="h-4 w-4" style={{ color: `hsl(var(${cssVar}))` }} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">{tool.title}</div>
                        <div className="truncate text-xs text-muted-foreground">{tool.description}</div>
                      </div>
                      <ArrowRight className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {quickTags.map((tag) => (
              <button
                key={tag}
                onClick={() => handleTagClick(tag)}
                className="rounded-full border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-accent hover:text-foreground"
              >
                {tag}
              </button>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-success" /> All systems operational</span>
            <span aria-hidden className="hidden sm:inline">|</span>
            <span>Private processing in your browser</span>
            <span aria-hidden className="hidden sm:inline">|</span>
            <span>Updated weekly</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
