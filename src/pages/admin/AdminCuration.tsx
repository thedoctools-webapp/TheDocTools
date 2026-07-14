// Wave 12: Editorial curation dashboard — feature toggles + sort rank per tool.
import { useMemo, useState } from "react";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { useCurationTools, useUpdateCuration, type CurationTool } from "@/hooks/admin/useCuration";
import { usePublicCategories } from "@/hooks/useToolDiscovery";

export default function AdminCuration() {
  const [activeCategory, setActiveCategory] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState("");
  const { data: categories } = usePublicCategories();
  const { data: tools, isLoading } = useCurationTools(activeCategory);
  const update = useUpdateCuration();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tools ?? [];
    return (tools ?? []).filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q),
    );
  }, [tools, search]);

  const featuredCount = (tools ?? []).filter((t) => t.is_featured).length;

  async function apply(patch: Parameters<typeof update.mutateAsync>[0], label: string) {
    try {
      await update.mutateAsync(patch);
      toast.success(label);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed");
    }
  }

  return (
    <main className="container mx-auto px-4 py-10 space-y-6">
      <SEOHead
        title="Editorial Curation | Admin | DocTools"
        description="Feature tools and control ordering on the public Discover surface."
      />
      <header className="space-y-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" aria-hidden />
          <h1 className="text-3xl font-semibold tracking-tight">Editorial Curation</h1>
        </div>
        <p className="text-muted-foreground max-w-2xl">
          Toggle the Featured flag to promote tools to the Discover hero row, and adjust rank to
          control ordering. Category spotlights use rank within their category.
        </p>
      </header>

      <Card>
        <CardHeader className="space-y-3">
          <CardTitle className="text-base">Filters</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={activeCategory ? "outline" : "secondary"}
              size="sm"
              onClick={() => setActiveCategory(undefined)}
            >
              All tools
            </Button>
            {(categories ?? []).map((c) => (
              <Button
                key={c.id}
                type="button"
                variant={activeCategory === c.id ? "secondary" : "outline"}
                size="sm"
                onClick={() => setActiveCategory(c.id)}
              >
                {c.name}
              </Button>
            ))}
          </div>
          <Input
            type="search"
            placeholder="Search tools by title, slug, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search curation list"
          />
          <p className="text-xs text-muted-foreground">
            {featuredCount} featured of {(tools ?? []).length} tools in scope.
          </p>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tools</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tools match your filters.</p>
          ) : (
            <ul className="divide-y">
              {filtered.map((tool) => (
                <CurationRow
                  key={tool.id}
                  tool={tool}
                  onToggleFeatured={(next) =>
                    apply(
                      { id: tool.id, is_featured: next },
                      next ? `Featured "${tool.title}"` : `Unfeatured "${tool.title}"`,
                    )
                  }
                  onRankChange={(next) =>
                    apply(
                      { id: tool.id, sort_order: next },
                      `Rank set to ${next ?? "auto"} for "${tool.title}"`,
                    )
                  }
                  onNudge={(dir) => {
                    const current = tool.sort_order ?? 100;
                    const next = Math.max(0, current + (dir === "up" ? -10 : 10));
                    apply(
                      { id: tool.id, sort_order: next },
                      `Rank ${dir === "up" ? "raised" : "lowered"} for "${tool.title}"`,
                    );
                  }}
                  pending={update.isPending}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

function CurationRow({
  tool,
  onToggleFeatured,
  onRankChange,
  onNudge,
  pending,
}: {
  tool: CurationTool;
  onToggleFeatured: (next: boolean) => void;
  onRankChange: (next: number | null) => void;
  onNudge: (dir: "up" | "down") => void;
  pending: boolean;
}) {
  const [rank, setRank] = useState<string>(
    tool.sort_order == null ? "" : String(tool.sort_order),
  );
  return (
    <li className="py-3 flex flex-col md:flex-row md:items-center gap-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-medium truncate">{tool.title}</p>
          {tool.is_featured && (
            <Badge variant="secondary" className="text-xs">
              Featured
            </Badge>
          )}
          <code className="text-xs text-muted-foreground truncate">{tool.slug}</code>
        </div>
        {tool.description && (
          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{tool.description}</p>
        )}
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Featured</span>
          <Switch
            checked={tool.is_featured}
            onCheckedChange={onToggleFeatured}
            disabled={pending}
            aria-label={`Toggle featured for ${tool.title}`}
          />
        </label>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onNudge("up")}
            disabled={pending}
            aria-label={`Raise rank of ${tool.title}`}
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Input
            type="number"
            className="w-20"
            value={rank}
            onChange={(e) => setRank(e.target.value)}
            onBlur={() => {
              const parsed = rank.trim() === "" ? null : Number(rank);
              const normalized =
                parsed == null || Number.isNaN(parsed) ? null : Math.max(0, Math.floor(parsed));
              if (normalized !== (tool.sort_order ?? null)) onRankChange(normalized);
            }}
            aria-label={`Sort rank for ${tool.title}`}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onNudge("down")}
            disabled={pending}
            aria-label={`Lower rank of ${tool.title}`}
          >
            <ArrowDown className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </li>
  );
}
