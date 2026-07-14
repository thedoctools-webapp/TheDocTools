// Wave 7/12/13: Public discovery — hero picks, category spotlights, filters, sort, tag facets.
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X } from "lucide-react";
import ToolDiscoveryGrid from "@/components/ToolDiscoveryGrid";
import SEOHead from "@/components/SEOHead";
import {
  usePublicCategories,
  useToolTagFacets,
  type DiscoverySort,
} from "@/hooks/useToolDiscovery";

export default function DiscoverTools() {
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sort, setSort] = useState<DiscoverySort>("featured");

  const { data: categories } = usePublicCategories();
  const { data: tagFacets } = useToolTagFacets(categoryId);

  const activeCategory = useMemo(
    () => categories?.find((c) => c.id === categoryId),
    [categories, categoryId],
  );

  const filtersActive = q || categoryId || selectedTags.length > 0 || sort !== "featured";

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  function resetFilters() {
    setQ("");
    setCategoryId(undefined);
    setSelectedTags([]);
    setSort("featured");
  }

  return (
    <main className="container mx-auto px-4 py-10 space-y-10">
      <SEOHead
        title="Discover Tools | DocTools"
        description="Browse featured document, PDF, and image tools on DocTools with filters, tag facets, and sorting."
      />
      <header className="space-y-3 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight">Discover Tools</h1>
        <p className="text-muted-foreground">
          Explore featured tools and highly-rated utilities from the DocTools catalog.
        </p>
      </header>

      {/* Controls */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <Input
            type="search"
            placeholder="Search tools..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search public tools"
            className="md:max-w-md"
          />
          <Select value={sort} onValueChange={(v) => setSort(v as DiscoverySort)}>
            <SelectTrigger className="md:w-48" aria-label="Sort tools">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="featured">Featured first</SelectItem>
              <SelectItem value="popular">Most popular</SelectItem>
              <SelectItem value="newest">Recently updated</SelectItem>
              <SelectItem value="az">A to Z</SelectItem>
            </SelectContent>
          </Select>
          {filtersActive && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              <X className="h-4 w-4 mr-1" aria-hidden />
              Reset
            </Button>
          )}
        </div>

        {/* Category chips */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <Button
            type="button"
            size="sm"
            variant={categoryId ? "outline" : "secondary"}
            onClick={() => {
              setCategoryId(undefined);
              setSelectedTags([]);
            }}
          >
            All categories
          </Button>
          {(categories ?? []).map((c) => (
            <Button
              key={c.id}
              type="button"
              size="sm"
              variant={categoryId === c.id ? "secondary" : "outline"}
              onClick={() => {
                setCategoryId((prev) => (prev === c.id ? undefined : c.id));
                setSelectedTags([]);
              }}
            >
              {c.name}
            </Button>
          ))}
        </div>

        {/* Tag facets */}
        {tagFacets && tagFacets.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by tag">
            {tagFacets.map((t) => {
              const active = selectedTags.includes(t.tag);
              return (
                <button
                  key={t.tag}
                  type="button"
                  onClick={() => toggleTag(t.tag)}
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full"
                  aria-pressed={active}
                >
                  <Badge
                    variant={active ? "default" : "outline"}
                    className="cursor-pointer text-xs"
                  >
                    {t.tag}
                    <span className="ml-1 opacity-70">({t.count})</span>
                  </Badge>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Results */}
      {!filtersActive && (
        <>
          <ToolDiscoveryGrid
            heading="Hero picks"
            featuredOnly
            limit={6}
            sort="featured"
            emptyLabel="No featured tools yet."
          />
          {(categories ?? []).slice(0, 3).map((c) => (
            <ToolDiscoveryGrid
              key={c.id}
              heading={`${c.name} spotlight`}
              categoryId={c.id}
              limit={6}
              sort="featured"
              emptyLabel={`No ${c.name} tools yet.`}
            />
          ))}
        </>
      )}

      <ToolDiscoveryGrid
        heading={
          activeCategory
            ? `${activeCategory.name}${q ? ` matching "${q}"` : ""}`
            : q
            ? "Search results"
            : "All tools"
        }
        q={q || undefined}
        categoryId={categoryId}
        tags={selectedTags.length > 0 ? selectedTags : undefined}
        sort={sort}
        limit={60}
        emptyLabel={
          filtersActive
            ? "No tools match your filters."
            : "No public tools yet."
        }
      />
    </main>
  );
}
