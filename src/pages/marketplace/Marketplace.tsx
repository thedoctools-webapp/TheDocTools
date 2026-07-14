// Wave 10 | Public marketplace surface with featured, search, categories, install counts.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Package, Star, Search, TrendingUp } from "lucide-react";
import {
  useFeaturedListings,
  useMarketplaceSearch,
  useMarketplaceCategories,
} from "@/hooks/useMarketplacePublic";
import { useInstallCountFor } from "@/hooks/useMarketplaceAdmin";

function priceLabel(price_cents: number | null | undefined, currency: string | null | undefined) {
  if (!price_cents || price_cents <= 0) return "Free";
  return `${(price_cents / 100).toFixed(2)} ${currency ?? "USD"}`;
}

function ListingCard({ l }: { l: Record<string, unknown> }) {
  const listing = l as {
    id: string; slug: string; name: string; description: string | null;
    category: string | null; price_cents: number | null; currency: string | null;
    thumbnail: string | null; tags: string[] | null; is_featured: boolean;
  };
  const { data: installs } = useInstallCountFor(listing.id);
  return (
    <Link to={`/marketplace/${listing.slug}`} className="group">
      <Card className="p-5 hover:border-primary/60 transition-colors h-full flex flex-col">
        <div className="flex items-start gap-3 mb-3">
          {listing.thumbnail ? (
            <img src={listing.thumbnail} alt="" className="h-12 w-12 rounded object-cover" loading="lazy" />
          ) : (
            <div className="h-12 w-12 rounded bg-muted flex items-center justify-center">
              <Package className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold truncate group-hover:text-primary">{listing.name}</h3>
              {listing.is_featured ? (
                <Badge variant="secondary" className="shrink-0">
                  <Star className="h-3 w-3 mr-1 text-amber-500" aria-hidden="true" /> Featured
                </Badge>
              ) : null}
            </div>
            {listing.category ? (
              <Badge variant="outline" className="text-xs mt-1">{listing.category}</Badge>
            ) : null}
          </div>
        </div>
        <p className="text-sm text-muted-foreground line-clamp-3 mb-3 flex-1">
          {listing.description ?? "No description yet."}
        </p>
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">{priceLabel(listing.price_cents, listing.currency)}</span>
          {installs ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <TrendingUp className="h-3 w-3" aria-hidden="true" /> {installs} installs
            </span>
          ) : null}
        </div>
      </Card>
    </Link>
  );
}

export default function Marketplace() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string>("all");
  const { data: featured } = useFeaturedListings(6);
  const { data: listings, isLoading } = useMarketplaceSearch({ q, category });
  const { data: categories } = useMarketplaceCategories();

  const nonFeatured = useMemo(() => {
    // When filtering, don't dedupe (users expect their query to fully populate the grid)
    if (q.trim() || category !== "all") return listings ?? [];
    const featuredIds = new Set((featured ?? []).map((f) => f.id));
    return (listings ?? []).filter((l) => !featuredIds.has(l.id));
  }, [listings, featured, q, category]);

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 font-display">Marketplace</h1>
          <p className="text-muted-foreground max-w-2xl">
            Extensions, integrations, and community tools for DocTools. Install into your workspace with one click.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-8">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search listings..."
              className="pl-9"
              aria-label="Search marketplace"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 rounded-md border bg-background px-3 text-sm"
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {(categories ?? []).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          {q || category !== "all" ? (
            <Button variant="ghost" onClick={() => { setQ(""); setCategory("all"); }}>Clear</Button>
          ) : null}
        </div>

        {!q && category === "all" && featured && featured.length > 0 ? (
          <section className="mb-10">
            <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" aria-hidden="true" /> Featured
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {featured.map((l) => <ListingCard key={l.id} l={l as unknown as Record<string, unknown>} />)}
            </div>
          </section>
        ) : null}

        <section>
          <h2 className="text-lg font-semibold mb-3">
            {q || category !== "all" ? "Results" : "All listings"}
          </h2>
          {isLoading ? (
            <p className="text-muted-foreground">Loading listings...</p>
          ) : !nonFeatured.length ? (
            <Card className="p-12 text-center">
              <Package className="h-10 w-10 mx-auto mb-3 text-muted-foreground" aria-hidden="true" />
              <h3 className="font-semibold mb-1">No listings found</h3>
              <p className="text-sm text-muted-foreground">
                {q || category !== "all" ? "Try a different search or category." : "Developer submissions will appear here."}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {nonFeatured.map((l) => <ListingCard key={l.id} l={l as unknown as Record<string, unknown>} />)}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
