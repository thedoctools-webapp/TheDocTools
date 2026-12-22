import { PAID_PLANS_VISIBLE } from "@/lib/paidPlans";
import { useCallback, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, Star, Wrench, X } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { categories, filterCategories, ToolDef } from "@/lib/toolCategories";
import { usePublicToolCatalog } from "@/hooks/usePublicToolCatalog";
import TeamCostCalculator from "@/components/tool/TeamCostCalculator";
import ToolRecommender from "@/components/tool/ToolRecommender";
import { getPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";
import { useFavoriteTools } from "@/hooks/useFavoriteTools";
import { useRecentTools } from "@/hooks/useRecentTools";
import { useToolScreenshotUrl } from "@/hooks/useToolScreenshotUrl";

// Facet definitions map user-friendly filters to the underlying tag/href
// signals baked into toolCategories. Each predicate returns true when a
// tool belongs to the facet.
type Facet = { id: string; label: string; match: (t: ToolDef) => boolean };

const FILE_TYPE_FACETS: Facet[] = [
  { id: "pdf", label: "PDF", match: (t) => t.tags.includes("pdf") || t.href.includes("pdf") },
  { id: "image", label: "Image", match: (t) => t.tags.some((x) => ["image", "jpg", "png", "webp", "heic", "svg", "gif", "bmp"].includes(x)) },
  { id: "word", label: "Word", match: (t) => t.tags.some((x) => ["word", "docx"].includes(x)) },
  { id: "excel", label: "Excel", match: (t) => t.tags.some((x) => ["excel", "xlsx", "csv", "spreadsheet"].includes(x)) },
  { id: "ppt", label: "PowerPoint", match: (t) => t.tags.some((x) => ["powerpoint", "pptx", "presentation"].includes(x)) },
  { id: "text", label: "Text", match: (t) => t.tags.some((x) => ["text", "txt", "markdown", "json"].includes(x)) },
];

const ACTION_FACETS: Facet[] = [
  { id: "convert", label: "Convert", match: (t) => t.tags.includes("convert") },
  { id: "compress", label: "Compress", match: (t) => t.tags.some((x) => ["compress", "reduce", "optimize"].includes(x)) },
  { id: "merge", label: "Merge", match: (t) => t.tags.some((x) => ["merge", "combine", "join"].includes(x)) },
  { id: "split", label: "Split", match: (t) => t.tags.some((x) => ["split", "separate", "divide"].includes(x)) },
  { id: "edit", label: "Edit", match: (t) => t.tags.some((x) => ["edit", "annotate", "highlight", "replace"].includes(x)) },
  { id: "extract", label: "Extract", match: (t) => t.tags.some((x) => ["extract", "ocr"].includes(x)) },
  { id: "protect", label: "Protect", match: (t) => t.tags.some((x) => ["protect", "unlock", "sign", "redact", "privacy"].includes(x)) },
];

type CatalogTool = ToolDef & { pricing?: string | null; screenshot?: string | null };

type SortMode = "category" | "name" | "popular";
const SORT_MODES: { id: SortMode; label: string }[] = [
  { id: "category", label: "By category" },
  { id: "name", label: "Name (A-Z)" },
  { id: "popular", label: "Most popular" },
];
const PAGE_SIZE = 48;

const AllTools = () => {
  // Every filter lives in the URL so a filtered view is shareable and the
  // back button works. State is derived from the query string, never mirrored.
  const [params, setParams] = useSearchParams();
  const { isFavorite, toggleFavorite } = useFavoriteTools();
  const { addRecent } = useRecentTools();
  const query = params.get("q") ?? "";
  const activeFileTypes = useMemo(
    () => new Set((params.get("type") ?? "").split(",").filter(Boolean)),
    [params]
  );
  const activeActions = useMemo(
    () => new Set((params.get("action") ?? "").split(",").filter(Boolean)),
    [params]
  );
  const sort = (SORT_MODES.find((s) => s.id === params.get("sort"))?.id ?? "category") as SortMode;
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);

  const updateParams = useCallback(
    (patch: Record<string, string | null>, opts?: { keepPage?: boolean }) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          if (!opts?.keepPage) next.delete("page");
          return next;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  const setQuery = useCallback((value: string) => updateParams({ q: value || null }), [updateParams]);
  const seo = getPageSEO("/tools");

  const { data: dbTools = [] } = usePublicToolCatalog();

  // The database is the source of truth for names, descriptions and pricing.
  // Built-in definitions supply icons/colors; database-only entries get a
  // neutral icon so newly added tools appear without a code change.
  // `cat` narrows the page to one top-level category group so menu links can
// deep-link straight here instead of bouncing to a home-page anchor.
  const catLabels = useMemo(() => {
    const value = params.get("cat");
    const found = filterCategories.find((f) => f.value === value);
    return found && "match" in found && found.match ? new Set(found.match as string[]) : null;
  }, [params]);

  const catalogCategories = useMemo(() => {
    const bySlug = new Map(dbTools.map((t) => [t.slug, t]));
    const used = new Set<string>();
    const merged = categories.map((cat) => ({
      ...cat,
      tools: cat.tools.map((t) => {
        const slug = t.href.replace(/^\/+/, "");
        const row = bySlug.get(slug);
        if (!row) return t as CatalogTool;
        used.add(slug);
        return {
          ...t,
          title: row.title || row.name || t.title,
          description: row.description || t.description,
          pricing: row.pricing,
          screenshot: row.screenshot_url,
        } as CatalogTool;
      }),
    }));

    const extras = dbTools.filter((t) => !used.has(t.slug));
    if (extras.length > 0) {
      const byLabel = new Map(merged.map((c) => [c.label, c]));
      for (const row of extras) {
        const tool: CatalogTool = {
          title: row.title || row.name,
          description: row.description ?? "",
          icon: Wrench,
          colorClass: "bg-primary",
          href: row.link || `/${row.slug}`,
          tags: row.tags ?? [],
          isPopular: row.is_featured ?? false,
          pricing: row.pricing,
          screenshot: row.screenshot_url,
        };
        const label = row.category_label || "More tools";
        const target = byLabel.get(label);
        if (target) target.tools = [...target.tools, tool];
        else {
          const cat = { label, description: "", tools: [tool] } as (typeof merged)[number];
          byLabel.set(label, cat);
          merged.push(cat);
        }
      }
    }
    return catLabels ? merged.filter((c) => catLabels.has(c.label)) : merged;
  }, [dbTools, catLabels]);

  const allTools = useMemo(() => {
    const seen = new Map<string, CatalogTool>();
    for (const cat of catalogCategories) {
      for (const t of cat.tools) if (!seen.has(t.href)) seen.set(t.href, t);
    }
    return Array.from(seen.values());
  }, [catalogCategories]);

  const q = query.trim().toLowerCase();

  const toggleFacet = (key: "type" | "action", set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    updateParams({ [key]: Array.from(next).join(",") || null });
  };

  const clearAll = () => updateParams({ q: null, type: null, action: null });

  const filterTool = (t: ToolDef) => {
    if (q && !(
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.tags.some((tag) => tag.toLowerCase().includes(q))
    )) return false;
    if (activeFileTypes.size > 0) {
      const facets = FILE_TYPE_FACETS.filter((f) => activeFileTypes.has(f.id));
      if (!facets.some((f) => f.match(t))) return false;
    }
    if (activeActions.size > 0) {
      const facets = ACTION_FACETS.filter((f) => activeActions.has(f.id));
      if (!facets.some((f) => f.match(t))) return false;
    }
    return true;
  };

  const filteredCategories = useMemo(() => {
    return catalogCategories
      .map((cat) => ({ ...cat, tools: cat.tools.filter(filterTool) }))
      .filter((cat) => cat.tools.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogCategories, q, activeFileTypes, activeActions]);

  const totalCount = allTools.length;
  const matchCount = filteredCategories.reduce((n, c) => n + c.tools.length, 0);
  const hasFilter = q.length > 0 || activeFileTypes.size > 0 || activeActions.size > 0;

  // Sorted views are flat and paginated so a large catalog stays fast to render.
  const sortedMatches = useMemo(() => {
    if (sort === "category") return [];
    const matches = allTools.filter(filterTool);
    matches.sort((a, b) =>
      sort === "popular" && Number(b.isPopular ?? false) - Number(a.isPopular ?? false) !== 0
        ? Number(b.isPopular ?? false) - Number(a.isPopular ?? false)
        : a.title.localeCompare(b.title)
    );
    return matches;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allTools, sort, q, activeFileTypes, activeActions]);

  const totalPages = Math.max(1, Math.ceil(sortedMatches.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => sortedMatches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [sortedMatches, currentPage]
  );

  // Keep an out-of-range ?page= in the URL from sticking around after filtering.
  useEffect(() => {
    if (page > totalPages) updateParams({ page: null }, { keepPage: false });
  }, [page, totalPages, updateParams]);

  const goToPage = (next: number) =>
    updateParams({ page: next <= 1 ? null : String(next) }, { keepPage: true });

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: seo.title,
        description: seo.description,
        url: `${SITE_ORIGIN}/tools`,
        publisher: { "@type": "Organization", name: "DocTools", url: SITE_ORIGIN },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "All Tools", item: `${SITE_ORIGIN}/tools` },
        ],
      },
      {
        "@type": "ItemList",
        name: "All DocTools utilities",
        numberOfItems: totalCount,
        itemListElement: allTools.slice(0, 100).map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${SITE_ORIGIN}${t.href}`,
          name: t.title,
        })),
      },
    ],
  };

  const Chip = ({
    active,
    label,
    onClick,
  }: {
    active: boolean;
    label: string;
    onClick: () => void;
  }) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        // 44px tall on touch screens, compact on desktop.
        "inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-xs font-medium transition-colors sm:h-8 sm:px-3",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
      )}
    >
      {label}
    </button>
  );

  const ToolCard = ({ t }: { t: CatalogTool }) => {
    const Icon = t.icon;
    const screenshotUrl = useToolScreenshotUrl(t.screenshot);
    const fav = isFavorite(t.href);
    return (
      <div className="relative h-full">
      <button
        type="button"
        onClick={() => void toggleFavorite(t.href)}
        aria-label={fav ? `Remove ${t.title} from favorites` : `Add ${t.title} to favorites`}
        aria-pressed={fav}
        className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
      >
        <Star className={cn("h-4 w-4", fav && "fill-primary text-primary")} />
      </button>
      <Link
        to={t.href}
        onClick={() => addRecent(t.href)}
        className="steel-bay steel-bay-interactive group flex h-full min-h-[92px] items-start gap-3 rounded-2xl p-4 pr-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {screenshotUrl ? (
          <img
            src={screenshotUrl}
            alt=""
            loading="lazy"
            className="h-12 w-16 shrink-0 rounded-lg border border-border/60 object-cover"
          />
        ) : (
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40"
            aria-hidden="true"
          >
            <Icon className="h-4 w-4 text-primary" strokeWidth={1.8} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="line-clamp-1 font-display text-sm font-bold text-foreground">
              {t.title}
            </span>
            {t.isPopular && (
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                Popular
              </Badge>
            )}
            {t.isNew && <Badge className="h-4 px-1.5 text-[10px]">New</Badge>}
            {t.pricing && (
              <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                {t.pricing}
              </Badge>
            )}
          </span>
          <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground">
            {t.description}
          </span>
        </span>
      </Link>
      </div>
    );
  };

  const facetRows = (
    <>
            <div className="mt-3 flex items-center gap-2 flex-wrap" role="group" aria-label="Filter by file type">
              <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">File type</span>
              {FILE_TYPE_FACETS.map((f) => (
                <Chip
                  key={f.id}
                  label={f.label}
                  active={activeFileTypes.has(f.id)}
                  onClick={() => toggleFacet("type", activeFileTypes, f.id)}
                />
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2 flex-wrap" role="group" aria-label="Filter by action">
              <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">Action</span>
              {ACTION_FACETS.map((f) => (
                <Chip
                  key={f.id}
                  label={f.label}
                  active={activeActions.has(f.id)}
                  onClick={() => toggleFacet("action", activeActions, f.id)}
                />
              ))}
              {hasFilter && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAll}
                  className="ml-auto h-8 px-2 text-xs"
                >
                  <X className="mr-1 h-3.5 w-3.5" /> Clear filters
                </Button>
              )}
            </div>
    </>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead
        title={seo.title}
        description={seo.description}
        canonical={`${SITE_ORIGIN}/tools`}
        jsonLd={jsonLd}
      />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-6xl py-8 md:py-12">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">/</span>
            <span className="text-foreground">All tools</span>
          </nav>

          <header className="mb-6 max-w-2xl">
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              All tools
            </h1>
            <p className="mt-3 text-base text-muted-foreground md:text-lg">
              Browse every one of the {totalCount}+ browser-based utilities. Files are processed on your device, never uploaded.
            </p>
          </header>

          {/* Sticky search + filters. Persists on both mobile and desktop
              scroll so users never lose the primary way to find a tool. */}
          <div className="-mx-4 mb-6 border-b bg-background px-4 py-3 md:-mx-6 md:px-6">
            <label htmlFor="all-tools-search" className="sr-only">
              Search tools
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="all-tools-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${totalCount}+ tools by name, description or tag`}
                className="h-11 pl-9 pr-10"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="hidden md:block">{facetRows}</div>
            <div className="mt-3 md:hidden">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="h-11 w-full justify-center gap-2">
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                    Filters{activeFileTypes.size + activeActions.size > 0 ? ` (${activeFileTypes.size + activeActions.size})` : ""}
                  </Button>
                </SheetTrigger>
                <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl">
                  <SheetHeader><SheetTitle>Filter tools</SheetTitle></SheetHeader>
                  <div className="py-2">{facetRows}</div>
                  <SheetClose asChild>
                    <Button className="mt-4 h-11 w-full">Show {matchCount} tools</Button>
                  </SheetClose>
                </SheetContent>
              </Sheet>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {hasFilter
                  ? `${matchCount} of ${totalCount} tools match`
                  : `Showing all ${totalCount} tools`}
              </p>
              <div className="flex items-center gap-2">
                <label htmlFor="all-tools-sort" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Sort
                </label>
                <select
                  id="all-tools-sort"
                  value={sort}
                  onChange={(e) => updateParams({ sort: e.target.value === "category" ? null : e.target.value })}
                  className="h-8 rounded-lg border border-border bg-card px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {SORT_MODES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className={PAID_PLANS_VISIBLE ? "mb-10 grid grid-cols-1 items-start gap-6 lg:grid-cols-3" : "mb-10"}>
            <div className="lg:col-span-1">
              <ToolRecommender query={query} onPick={(v) => setQuery(v)} />
            </div>
            {PAID_PLANS_VISIBLE && (
              <div className="lg:col-span-2">
                <TeamCostCalculator />
              </div>
            )}
          </div>

          {matchCount === 0 ? (
            <div className="steel-bay steel-bay-inset p-10 text-center">
              <p className="text-muted-foreground">
                No tools match your filters{q ? <> for &ldquo;{query}&rdquo;</> : null}.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={clearAll}>
                Clear filters
              </Button>
            </div>
          ) : sort !== "category" ? (
            <div className="space-y-6">
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {pageItems.map((t) => (
                  <li key={t.href}>
                    <ToolCard t={t} />
                  </li>
                ))}
              </ul>
              {totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-center gap-3 pt-2"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => goToPage(currentPage - 1)}
                  >
                    <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => goToPage(currentPage + 1)}
                  >
                    Next <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </nav>
              )}
            </div>
          ) : (
            <div className="space-y-12">
              {filteredCategories.map((cat) => (
                <section key={cat.label} aria-labelledby={`cat-${cat.label}`}>
                  <div className="mb-4 flex items-baseline justify-between">
                    <h2
                      id={`cat-${cat.label}`}
                      className="font-display text-xl font-bold text-foreground"
                    >
                      {cat.label}
                    </h2>
                    <span className="text-xs text-muted-foreground">{cat.tools.length} tools</span>
                  </div>
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {cat.tools.map((t) => (
                      <li key={t.href}>
                        <ToolCard t={t as CatalogTool} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default AllTools;
