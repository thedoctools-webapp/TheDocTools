import { usePendingListings, useModerateListing } from "@/hooks/useMarketplace";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function MarketplaceModeration() {
  const { data, isLoading } = usePendingListings();
  const moderate = useModerateListing();

  return (
    <main className="container mx-auto px-4 py-10 max-w-5xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Marketplace Moderation</h1>
        <p className="text-muted-foreground">
          Review and approve pending marketplace listings.
        </p>
      </header>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : data && data.length > 0 ? (
        <div className="space-y-4">
          {data.map((l) => (
            <Card key={l.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{l.name}</CardTitle>
                    <CardDescription className="mt-1">
                      <span className="font-mono text-xs">{l.slug}</span>
                      {l.category && <> | {l.category}</>}
                    </CardDescription>
                  </div>
                  <Badge variant={l.status === "pending" ? "default" : "secondary"}>
                    {l.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {l.description ?? "No description provided."}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => moderate.mutate({ id: l.id, status: "published" })}
                    disabled={moderate.isPending}
                  >
                    Approve & publish
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => moderate.mutate({ id: l.id, status: "in_review" })}
                    disabled={moderate.isPending}
                  >
                    Mark in review
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => moderate.mutate({ id: l.id, status: "rejected" })}
                    disabled={moderate.isPending}
                  >
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-muted-foreground">
          No listings awaiting moderation.
        </div>
      )}
    </main>
  );
}
