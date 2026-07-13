import { useState } from "react";
import { Link } from "react-router-dom";
import { usePublishedListings } from "@/hooks/useMarketplace";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function Marketplace() {
  const [search, setSearch] = useState("");
  const { data, isLoading } = usePublishedListings(search);

  return (
    <main className="container mx-auto px-4 py-10 max-w-6xl">
      <header className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight mb-2">Marketplace</h1>
        <p className="text-muted-foreground">
          Discover community-built extensions, workflows, and integrations.
        </p>
      </header>

      <div className="mb-6">
        <Input
          placeholder="Search listings by name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-md"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : data && data.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.map((l) => (
            <Link key={l.id} to={`/marketplace/${l.slug}`} className="block">
              <Card className="h-full hover:border-primary transition-colors">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg">{l.name}</CardTitle>
                    {l.price_cents === 0 || l.price_cents == null ? (
                      <Badge variant="secondary">Free</Badge>
                    ) : (
                      <Badge>
                        {(l.currency ?? "USD").toUpperCase()} {(l.price_cents / 100).toFixed(2)}
                      </Badge>
                    )}
                  </div>
                  {l.category && (
                    <CardDescription className="text-xs uppercase tracking-wide">
                      {l.category}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {l.description ?? "No description provided."}
                  </p>
                  {l.tags && l.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-3">
                      {l.tags.slice(0, 4).map((t) => (
                        <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-muted-foreground">
          No listings found{search ? ` for "${search}"` : ""}.
        </div>
      )}
    </main>
  );
}
