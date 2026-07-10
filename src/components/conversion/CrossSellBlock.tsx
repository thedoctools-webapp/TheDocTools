import { Link } from "react-router-dom";
import { useMemo } from "react";
import { allTools } from "@/lib/toolCategories";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";

/**
 * CrossSellBlock | "People who used X next used Y" post-completion widget.
 * Uses a curated static co-occurrence map for now; the D+90 iteration reads
 * `tool_usage` co-occurrence from the backend.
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

export default function CrossSellBlock({ toolHref, className }: Props) {
  const suggestions = useMemo(() => {
    const slug = slugFromHref(toolHref);
    const nextSlugs = COOCCURRENCE[slug] ?? [];
    const matched = nextSlugs
      .map((s) => allTools.find((t) => t.href.endsWith(`/${s}`)))
      .filter((t): t is (typeof allTools)[number] => Boolean(t));
    if (matched.length >= 3) return matched.slice(0, 3);

    // Fallback: tools sharing the same colorClass (proxy for category)
    const current = allTools.find((t) => t.href === toolHref);
    if (!current) return matched;
    const same = allTools.filter(
      (t) => t.colorClass === current.colorClass && t.href !== current.href
    );
    for (const t of same) {
      if (matched.length >= 3) break;
      if (!matched.includes(t)) matched.push(t);
    }
    return matched.slice(0, 3);
  }, [toolHref]);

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
