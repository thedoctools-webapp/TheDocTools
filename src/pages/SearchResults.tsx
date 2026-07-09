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
                          <div className={`h-9 w-9 rounded-md flex items-center justify-center ${t.colorClass ?? "bg-muted"}`}>
                            <Icon className="h-4 w-4 text-white" />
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
            <p className="text-sm text-muted-foreground">No tools match your query. Try a broader keyword.</p>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
