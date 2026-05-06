import { motion } from "framer-motion";
import { Search, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useMemo, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { allTools } from "@/lib/toolCategories";
import { cn } from "@/lib/utils";

const quickTags = ["PDF", "Image", "JSON", "QR Code", "Converter", "Calculator"];

const HeroSection = () => {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase().trim();
    return allTools
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.includes(q))
      )
      .slice(0, 6);
  }, [query]);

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

  const handleTagClick = (tag: string) => {
    setQuery(tag);
    setOpen(true);
    setIdx(-1);
  };

  return (
    <section className="relative overflow-hidden py-20 md:py-28">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="container text-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center"
        >
          <span className="inline-block rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary mb-5">
            {Math.floor(allTools.length / 10) * 10}+ free online tools - no signup required
          </span>
          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl max-w-4xl leading-[1.1]">
            Every tool you need,
            <br className="hidden sm:block" />
            in one place
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground leading-relaxed sm:text-lg">
            PDF, image, developer and productivity tools. Process files instantly in your browser. 100% free.
          </p>

          {/* Search Bar */}
          <div ref={ref} className="relative mt-8 w-full max-w-xl">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={`Search ${allTools.length}+ tools... (e.g. merge PDF, compress image)`}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setOpen(true); setIdx(-1); }}
                onFocus={() => setOpen(true)}
                onKeyDown={handleKeyDown}
                className="h-12 pl-12 pr-4 text-sm rounded-xl border-border bg-card shadow-lg focus:shadow-xl focus:border-primary/40 transition-all"
              />
            </div>
            {open && results.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 rounded-xl border bg-popover p-2 shadow-2xl animate-fade-in-up z-50">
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
                      <div
                        className="flex h-8 w-8 items-center justify-center rounded-lg"
                        style={{ background: `hsl(var(${cssVar}) / 0.12)` }}
                      >
                        <Icon className="h-4 w-4" style={{ color: `hsl(var(${cssVar}))` }} />
                      </div>
                      <div className="min-w-0 text-left">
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

          {/* Quick Tags */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {quickTags.map((tag) => (
              <button
                key={tag}
                onClick={() => handleTagClick(tag)}
                className="rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {tag}
              </button>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
