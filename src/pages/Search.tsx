// Phase 15 | Public search page.
import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Search as SearchIcon } from "lucide-react";
import { search, logClick, type SearchResult } from "@/lib/search";

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [kind, setKind] = useState(params.get("kind") ?? "");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const query = params.get("q") ?? "";
    if (!query) return;
    setLoading(true);
    search(query, { kind: params.get("kind") || undefined })
      .then(setResults)
      .finally(() => setLoading(false));
  }, [params]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (kind) next.set("kind", kind);
    setParams(next);
  };

  return (
    <div className="container mx-auto max-w-3xl px-4 py-10">
      <Helmet>
        <title>{q ? `${q} | Search | DocTools` : "Search | DocTools"}</title>
        <meta name="description" content="Search tools, docs, and articles across DocTools." />
      </Helmet>
      <h1 className="mb-6 font-heading text-3xl font-bold">Search</h1>
      <form onSubmit={submit} className="mb-6 flex gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search tools, docs, articles..."
            className="pl-9"
            autoFocus
          />
        </div>
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">All</option>
          <option value="tool">Tools</option>
          <option value="doc">Docs</option>
          <option value="blog">Blog</option>
          <option value="workflow">Workflows</option>
        </select>
        <Button type="submit">Search</Button>
      </form>

      {loading && <p className="text-sm text-muted-foreground">Searching...</p>}
      {!loading && params.get("q") && results.length === 0 && (
        <p className="text-sm text-muted-foreground">No results for "{params.get("q")}".</p>
      )}

      <ul className="space-y-3">
        {results.map((r, i) => (
          <li key={r.id}>
            <Card className="p-4 transition-colors hover:bg-muted/40">
              <Link
                to={r.url || `/${r.slug}`}
                onClick={() => logClick(r.id, i)}
                className="block"
              >
                <div className="mb-1 flex items-center gap-2">
                  <Badge variant="secondary" className="capitalize">{r.kind}</Badge>
                  <span className="text-xs text-muted-foreground">score {r.score.toFixed(2)}</span>
                </div>
                <h2 className="font-semibold">{r.title}</h2>
                {r.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.excerpt}</p>}
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
