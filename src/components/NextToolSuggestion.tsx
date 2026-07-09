// Suggests 1-3 related tools after a successful run. Deterministic tag-overlap
// ranking over the local catalog: instant, free, private. Dismissible per-tool.
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { categories, type ToolDef } from "@/lib/toolCategories";
import { announce } from "@/lib/toolAnnouncer";

const DISMISS_KEY = "doctools.nextTool.dismissed";
const MAX_SUGGESTIONS = 3;

interface ScoredTool extends ToolDef {
  categoryLabel: string;
  score: number;
}

// Flatten once. Small (~380 tools) | negligible.
const CATALOG: (ToolDef & { categoryLabel: string })[] = (() => {
  const out: (ToolDef & { categoryLabel: string })[] = [];
  const seen = new Set<string>();
  for (const cat of categories) {
    for (const t of cat.tools) {
      if (seen.has(t.href)) continue;
      seen.add(t.href);
      out.push({ ...t, categoryLabel: cat.label });
    }
  }
  return out;
})();

function findCurrent(href: string) {
  return CATALOG.find((t) => t.href === href);
}

function rank(currentHref: string): ScoredTool[] {
  const current = findCurrent(currentHref);
  if (!current) return [];
  const curTags = new Set(current.tags.map((t) => t.toLowerCase()));
  const scored: ScoredTool[] = [];
  for (const t of CATALOG) {
    if (t.href === currentHref) continue;
    let score = 0;
    for (const tag of t.tags) {
      if (curTags.has(tag.toLowerCase())) score += 2;
    }
    if (t.categoryLabel === current.categoryLabel) score += 1;
    if (t.isPopular) score += 0.5;
    if (score > 0) scored.push({ ...t, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, MAX_SUGGESTIONS);
}

function readDismissed(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function writeDismissed(set: Set<string>) {
  try {
    localStorage.setItem(DISMISS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // storage unavailable | ignore
  }
}

interface Props {
  /** Override auto-detected current tool href (defaults to current route). */
  currentHref?: string;
}

const NextToolSuggestion = ({ currentHref }: Props) => {
  const location = useLocation();
  const href = currentHref ?? location.pathname;
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setDismissed(readDismissed());
  }, []);

  const suggestions = useMemo(() => rank(href), [href]);

  useEffect(() => {
    if (suggestions.length && !dismissed.has(href)) {
      announce(`Suggested next tools: ${suggestions.map((s) => s.title).join(", ")}.`);
    }
  }, [suggestions, dismissed, href]);

  if (!suggestions.length || dismissed.has(href)) return null;

  const handleDismiss = () => {
    const next = new Set(dismissed);
    next.add(href);
    setDismissed(next);
    writeDismissed(next);
  };

  return (
    <motion.aside
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.35 }}
      aria-label="Suggested next tools"
      className="relative mt-8 w-full max-w-2xl rounded-2xl border border-border bg-card/60 p-5 backdrop-blur"
    >
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss suggestions"
        className="absolute right-3 top-3 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-4 w-4" />
      </button>
      <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Continue with
      </p>
      <ul className="flex flex-col gap-2">
        {suggestions.map((s) => {
          const Icon = s.icon;
          return (
            <li key={s.href}>
              <Button
                asChild
                variant="ghost"
                className="group h-auto w-full justify-start gap-3 rounded-xl px-3 py-3 text-left"
              >
                <Link to={s.href}>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-foreground ${s.colorClass}`}
                    aria-hidden
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium text-foreground">
                      {s.title}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {s.description}
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
            </li>
          );
        })}
      </ul>
    </motion.aside>
  );
};

export default NextToolSuggestion;
