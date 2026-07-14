// Wave 11 | User-facing reviews dashboard.
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Star, Trash2, ExternalLink } from "lucide-react";
import { useMyToolReviews, useMyListingReviews, useDeleteMyToolReview, useDeleteMyListingReview } from "@/hooks/useMyReviews";

function Stars({ value }: { value: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`h-3.5 w-3.5 ${n <= value ? "fill-amber-500 text-amber-500" : "text-muted-foreground"}`}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

function statusBadge(status: string) {
  if (status === "approved") return <Badge variant="secondary">Approved</Badge>;
  if (status === "pending") return <Badge variant="outline">Pending review</Badge>;
  if (status === "rejected") return <Badge variant="destructive">Rejected</Badge>;
  return <Badge variant="outline">{status}</Badge>;
}

export default function MyReviews() {
  const { data: toolReviews, isLoading: toolsLoading } = useMyToolReviews();
  const { data: listingReviews, isLoading: listingsLoading } = useMyListingReviews();
  const deleteTool = useDeleteMyToolReview();
  const deleteListing = useDeleteMyListingReview();

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-4xl">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">My reviews</h1>
          <p className="text-muted-foreground">
            Ratings and reviews you have submitted across DocTools and the marketplace.
          </p>
        </header>

        <Tabs defaultValue="tools">
          <TabsList className="mb-6">
            <TabsTrigger value="tools">
              Tools {toolReviews?.length ? <Badge variant="secondary" className="ml-1">{toolReviews.length}</Badge> : null}
            </TabsTrigger>
            <TabsTrigger value="listings">
              Marketplace {listingReviews?.length ? <Badge variant="secondary" className="ml-1">{listingReviews.length}</Badge> : null}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tools" className="space-y-3">
            {toolsLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : !toolReviews?.length ? (
              <Card className="p-10 text-center text-muted-foreground">
                <p className="mb-3">You have not reviewed any tools yet.</p>
                <Button asChild variant="outline">
                  <Link to="/discover">Discover tools</Link>
                </Button>
              </Card>
            ) : (
              toolReviews.map((r) => (
                <Card key={r.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle className="text-base truncate">
                          {r.tool?.name ?? "Deleted tool"}
                        </CardTitle>
                        <CardDescription className="mt-1 flex items-center gap-2">
                          <Stars value={r.rating} />
                          {statusBadge(r.status)}
                          <span className="text-xs">
                            {new Date(r.updated_at).toLocaleDateString()}
                          </span>
                        </CardDescription>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        {r.tool?.slug ? (
                          <Button size="icon" variant="ghost" asChild aria-label="Open tool">
                            <Link to={`/${r.tool.slug}`}>
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          </Button>
                        ) : null}
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteTool.mutate(r.id)}
                          disabled={deleteTool.isPending}
                          aria-label="Delete review"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  {r.review ? (
                    <CardContent className="pt-0">
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">{r.review}</p>
                    </CardContent>
                  ) : null}
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="listings" className="space-y-3">
            {listingsLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : !listingReviews?.length ? (
              <Card className="p-10 text-center text-muted-foreground">
                <p className="mb-3">You have not reviewed any marketplace listings yet.</p>
                <Button asChild variant="outline">
                  <Link to="/marketplace">Browse marketplace</Link>
                </Button>
              </Card>
            ) : (
              listingReviews.map((r) => {
                const rec = r as {
                  id: string; rating: number; review: string | null; updated_at: string;
                  marketplace_listings: { slug: string; name: string } | null;
                };
                return (
                  <Card key={rec.id}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <CardTitle className="text-base truncate">
                            {rec.marketplace_listings?.name ?? "Deleted listing"}
                          </CardTitle>
                          <CardDescription className="mt-1 flex items-center gap-2">
                            <Stars value={rec.rating} />
                            <span className="text-xs">{new Date(rec.updated_at).toLocaleDateString()}</span>
                          </CardDescription>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          {rec.marketplace_listings?.slug ? (
                            <Button size="icon" variant="ghost" asChild aria-label="Open listing">
                              <Link to={`/marketplace/${rec.marketplace_listings.slug}`}>
                                <ExternalLink className="h-4 w-4" />
                              </Link>
                            </Button>
                          ) : null}
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteListing.mutate(rec.id)}
                            disabled={deleteListing.isPending}
                            aria-label="Delete review"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    {rec.review ? (
                      <CardContent className="pt-0">
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">{rec.review}</p>
                      </CardContent>
                    ) : null}
                  </Card>
                );
              })
            )}
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
}
