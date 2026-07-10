import { Link } from "react-router-dom";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { allTools } from "@/lib/toolCategories";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { supabase } from "@/integrations/supabase/client";

/**
 * CrossSellBlock | "People who used X next used Y" post-completion widget.
 * D+365 | ML-lite next-tool suggestions from `tool_usage` co-occurrence.
 * Falls back to a curated static map, then same-category tools.
 */
const COOCCURRENCE: Record<string, string[]> = {
  "merge-pdf": ["compress-pdf", "split-pdf", "pdf-to-word"],
  "compress-pdf": ["merge-pdf", "pdf-to-word", "pdf-to-image"],
  "split-pdf": ["merge-pdf", "compress-pdf", "rotate-pdf"],
  "compress-image": ["resize-image", "convert-image", "remove-background"],
  "resize-image": ["compress-image", "convert-image", "crop-image"],
  "json-formatter": ["json-to-csv", "yaml-to-json", "json-validator"],
  "qr-code-generator": ["barcode-generator", "url-shortener", "svg-optimizer"],
};

interface Props {
  toolHref?: string;
  className?: string;
}

function slugFromHref(href?: string) {
  if (!href) return "";
  return href.replace(/^\/+/, "").replace(/\/+$/, "").split("/").pop() ?? "";
}

function useSmartCoocurrence(slug: string) {
  return useQuery({
    queryKey: ["cross-sell.cooc", slug],
    enabled: !!slug,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<string[]> => {
      // Sessions that used this tool in the last 14 days.
      const since = new Date(Date.now() - 14 * 24 * 3600_000).toISOString();
      const { data: seeds } = await (supabase as any)
        .from("tool_usage")
        .select("session_id")
        .eq("tool_slug", slug)
        .gte("created_at", since)
        .limit(500);
      const sessions = Array.from(new Set((seeds ?? []).map((r: any) => r.session_id).filter(Boolean)));
      if (!sessions.length) return [];
      const { data: others } = await (supabase as any)
        .from("tool_usage")
        .select("tool_slug")
        .in("session_id", sessions)
        .neq("tool_slug", slug)
        .limit(2000);
      const counts = new Map<string, number>();
      for (const r of (others ?? []) as any[]) {
        counts.set(r.tool_slug, (counts.get(r.tool_slug) || 0) + 1);
      }
      return Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([s]) => s);
    },
  });
}

export default function CrossSellBlock({ toolHref, className }: Props) {
  const slug = slugFromHref(toolHref);
  const { data: smart } = useSmartCoocurrence(slug);

  const suggestions = useMemo(() => {
    const bySlug = (s: string) => allTools.find((t) => t.href.endsWith(`/${s}`));
    const matched: typeof allTools = [];
    const push = (s?: (typeof allTools)[number]) => {
      if (s && !matched.includes(s) && matched.length < 3) matched.push(s);
    };
    // 1. Backend-learned co-occurrence
    for (const s of smart ?? []) push(bySlug(s));
    // 2. Curated
    for (const s of COOCCURRENCE[slug] ?? []) push(bySlug(s));
    // 3. Same colorClass fallback
    const current = allTools.find((t) => t.href === toolHref);
    if (current) {
      for (const t of allTools) {
        if (t.colorClass === current.colorClass && t.href !== current.href) push(t);
      }
    }
    return matched;
  }, [toolHref, slug, smart]);

  if (suggestions.length === 0) return null;

  return (
    <div className={cn("rounded-2xl border bg-card p-5", className)}>
      <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        People also used
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {suggestions.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              to={tool.href}
              onClick={() => trackEvent("cross_sell_click", { from: toolHref, to: tool.href })}
              className="group flex items-center gap-3 rounded-lg border border-transparent bg-background p-3 transition-all hover:-translate-y-0.5 hover:border-primary/30"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">{tool.title}</div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
