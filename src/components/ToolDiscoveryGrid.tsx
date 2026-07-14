// Wave 7/13: Public discovery grid with filters + sort + tag facets.
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, Sparkles } from "lucide-react";
import {
  usePublicTools,
  useToolRatingSummary,
  type PublicTool,
  type DiscoverySort,
} from "@/hooks/useToolDiscovery";

interface ToolDiscoveryGridProps {
  categoryId?: string;
  featuredOnly?: boolean;
  q?: string;
  limit?: number;
  heading?: string;
  emptyLabel?: string;
  tags?: string[];
  sort?: DiscoverySort;
}

export default function ToolDiscoveryGrid({
  categoryId,
  featuredOnly,
  q,
  limit = 24,
  heading,
  emptyLabel = "No tools available yet.",
  tags,
  sort,
}: ToolDiscoveryGridProps) {
  const { data, isLoading, error } = usePublicTools({
    categoryId,
    featuredOnly,
    q,
    limit,
    tags,
    sort,
  });

  return (
    <section className="space-y-4">
      {heading && (
        <div className="flex items-center gap-2">
          {featuredOnly && <Sparkles className="h-4 w-4 text-primary" aria-hidden />}
          <h2 className="text-xl font-semibold tracking-tight">{heading}</h2>
        </div>
      )}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : error ? (
        <p className="text-sm text-destructive">Could not load tools.</p>
      ) : !data || data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.map((tool) => (
            <li key={tool.id}>
              <ToolCard tool={tool} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ToolCard({ tool }: { tool: PublicTool }) {
  const { data: summary } = useToolRatingSummary(tool.id);
  return (
    <Link to={`/tools/${tool.slug}`} className="block group focus:outline-none">
      <Card className="h-full transition-colors group-hover:border-primary/50 group-focus-visible:border-primary">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-medium leading-tight">{tool.title}</h3>
            {tool.is_featured && (
              <Badge variant="secondary" className="shrink-0 text-xs">
                Featured
              </Badge>
            )}
          </div>
          {tool.description && (
            <p className="text-sm text-muted-foreground line-clamp-2">{tool.description}</p>
          )}
          {tool.tags && tool.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {tool.tags.slice(0, 3).map((t) => (
                <span
                  key={t}
                  className="text-[10px] uppercase tracking-wide text-muted-foreground border rounded px-1.5 py-0.5"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
          {summary && summary.count > 0 && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground pt-1">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />
              <span className="font-medium text-foreground">{summary.average.toFixed(1)}</span>
              <span>
                ({summary.count} review{summary.count === 1 ? "" : "s"})
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
