// Phase 5: dedicated search results page for deep discovery.
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Search, SearchX } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToolSearch, pushRecentTool, allSearchableTools } from "@/hooks/useToolSearch";
import DashboardLayout from "@/components/dashboard/DashboardLayout";


export default function SearchResults() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const results = useToolSearch(q, 200);

  const grouped = useMemo(() => {
    const m = new Map<string, typeof results>();
    for (const r of results) {
      const k = r.categoryLabel ?? "Other";
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(r);
    }
    return Array.from(m.entries());
  }, [results]);

  return (
    <DashboardLayout>
      <Helmet>
        <title>{q ? `Search: ${q}` : "Search"} | DocTools</title>
        <meta name="description" content={`Search results for ${q || "tools"} across the DocTools catalog.`} />
      </Helmet>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Search</h1>
          <p className="text-sm text-muted-foreground">Fuzzy match across titles, tags, and descriptions.</p>
        </div>

        <div className="relative max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {})}
            placeholder="Search 500+ tools..."
            className="pl-9"
          />
        </div>

        <p className="text-sm text-muted-foreground">
          {results.length} result{results.length === 1 ? "" : "s"}{q ? ` for "${q}"` : ""}
        </p>

        <div className="space-y-6">
          {grouped.map(([label, items]) => (
            <section key={label}>
              <h2 className="text-sm font-medium text-muted-foreground mb-2">{label}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {items.map((t) => {
                  const Icon = t.icon;
                  return (
                    <Link
                      key={t.href}
                      to={t.href}
                      onClick={() => pushRecentTool(t.href)}
                      className="block"
                    >
                      <Card className="p-4 hover:border-primary/40 transition-colors h-full">
                        <div className="flex items-start gap-3">
                          <div className={`h-9 w-9 rounded-md flex items-center justify-center ${t.colorClass ?? "bg-muted"}`} aria-hidden="true">
                            <Icon className="h-4 w-4 text-primary-foreground" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium truncate">{t.title}</div>
                            <div className="text-xs text-muted-foreground line-clamp-2">{t.description}</div>
                          </div>
                        </div>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
          {results.length === 0 && (
            <div className="rounded-xl border border-dashed border-border/60 bg-card/40 p-8 text-center">
              <SearchX className="mx-auto h-10 w-10 text-muted-foreground/70" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                {q ? `No tools match "${q}"` : "Start typing to search"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {q ? "Try a broader keyword, or pick one of the popular tools below." : "Search across 350+ browser-based tools."}
              </p>
              <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-left">
                {allSearchableTools.filter((t) => t.isPopular).slice(0, 6).map((t) => {
                  const Icon = t.icon;
                  return (
                    <Link key={t.href} to={t.href} onClick={() => pushRecentTool(t.href)}>
                      <Card className="p-3 hover:border-primary/40 transition-colors">
                        <div className="flex items-center gap-2.5">
                          <div className={`h-8 w-8 rounded-md flex items-center justify-center ${t.colorClass ?? "bg-muted"}`} aria-hidden="true">
                            <Icon className="h-4 w-4 text-primary-foreground" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{t.title}</div>
                          </div>
                        </div>
                      </Card>
                    </Link>
                  );
                })}
              </div>
              <Button asChild variant="outline" className="mt-6">
                <Link to="/tools">Browse all tools</Link>
              </Button>
            </div>
          )}

        </div>
      </div>
    </DashboardLayout>
  );
}
