// Phase 5: fuzzy tool search with recent-tools memory. Client-side (privacy).
import { useMemo } from "react";
import Fuse from "fuse.js";
import { allTools, categories, type ToolDef } from "@/lib/toolCategories";

const RECENT_KEY = "doctools.recentTools";
const RECENT_MAX = 8;

export interface ScoredTool extends ToolDef {
  categoryLabel?: string;
  score?: number;
}

// Precomputed index: title/tags/description weighted, plus parent category.
const toolsWithCategory: ScoredTool[] = (() => {
  const out: ScoredTool[] = [];
  for (const cat of categories) {
    for (const t of cat.tools) out.push({ ...t, categoryLabel: cat.label });
  }
  const seen = new Set<string>();
  return out.filter((t) => (seen.has(t.href) ? false : (seen.add(t.href), true)));
})();

// Verb + intent synonyms | maps colloquial phrasing to canonical tool tags.
// Small, hand-tuned. Keep tokens lowercase, no punctuation.
const SYNONYMS: Record<string, string[]> = {
  shrink: ["compress"],
  smaller: ["compress"],
  reduce: ["compress"],
  minify: ["compress"],
  combine: ["merge"],
  join: ["merge"],
  concat: ["merge"],
  concatenate: ["merge"],
  divide: ["split"],
  separate: ["split"],
  turn: ["convert"],
  change: ["convert"],
  transform: ["convert"],
  export: ["convert"],
  spin: ["rotate"],
  flip: ["rotate"],
  lock: ["protect", "password"],
  unlock: ["remove password"],
  decrypt: ["unlock"],
  encrypt: ["protect"],
  sign: ["signature"],
  esign: ["signature"],
  blackout: ["redact"],
  hide: ["redact"],
  crop: ["trim"],
  ocr: ["extract text", "scan"],
  read: ["ocr"],
  screenshot: ["capture"],
  pdfa: ["archive"],
  watermark: ["stamp"],
  qr: ["qr code"],
  bg: ["background", "remove background"],
  gif: ["animated"],
  heic: ["iphone"],
};

function expandQuery(q: string): string {
  const lower = q.toLowerCase().trim();
  const tokens = lower.split(/\s+/).filter(Boolean);
  const extras = new Set<string>();
  for (const t of tokens) {
    for (const syn of SYNONYMS[t] ?? []) extras.add(syn);
  }
  // Multi-word intents ("make smaller", "get rid of")
  if (/\b(make|get|is)\b/.test(lower)) {
    if (/small|tiny|less/.test(lower)) extras.add("compress");
    if (/gone|rid|off/.test(lower)) extras.add("remove");
  }
  return extras.size ? `${q} ${Array.from(extras).join(" ")}` : q;
}

const fuse = new Fuse(toolsWithCategory, {
  keys: [
    { name: "title", weight: 0.5 },
    { name: "tags", weight: 0.3 },
    { name: "description", weight: 0.15 },
    { name: "categoryLabel", weight: 0.05 },
  ],
  threshold: 0.38,
  ignoreLocation: true,
  includeScore: true,
  minMatchCharLength: 2,
});

export function useToolSearch(query: string, limit = 40): ScoredTool[] {
  return useMemo(() => {
    const q = query.trim();
    if (!q) return toolsWithCategory.slice(0, limit);
    const expanded = expandQuery(q);
    return fuse
      .search(expanded, { limit })
      .map((r) => ({ ...r.item, score: r.score }));
  }, [query, limit]);
}

export function getRecentTools(): ScoredTool[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const hrefs: string[] = JSON.parse(raw);
    const map = new Map(toolsWithCategory.map((t) => [t.href, t]));
    return hrefs.map((h) => map.get(h)).filter(Boolean) as ScoredTool[];
  } catch {
    return [];
  }
}

export function pushRecentTool(href: string) {
  try {
    const existing = getRecentTools().map((t) => t.href).filter((h) => h !== href);
    const next = [href, ...existing].slice(0, RECENT_MAX);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* no-op */
  }
}

export const allSearchableTools = toolsWithCategory;
