// Wave 10 | Public listing detail with install/launch + reviews.
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ArrowLeft, Package, Star, ExternalLink, TrendingUp } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  useListingReviews,
  useMyListingReview,
  useSubmitListingReview,
  useInstallListing,
} from "@/hooks/useMarketplacePublic";
import { useInstallCountFor } from "@/hooks/useMarketplaceAdmin";

function Stars({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= value;
        const Cmp = onChange ? "button" : "span";
        return (
          <Cmp
            key={n}
            type={onChange ? "button" : undefined}
            onClick={onChange ? () => onChange(n) : undefined}
            className={onChange ? "cursor-pointer" : ""}
            aria-label={onChange ? `${n} star${n > 1 ? "s" : ""}` : undefined}
          >
            <Star className={`h-4 w-4 ${filled ? "fill-amber-500 text-amber-500" : "text-muted-foreground"}`} />
          </Cmp>
        );
      })}
    </div>
  );
}

export default function ListingDetail() {
  const { slug = "" } = useParams();
  const { user } = useAuth();

  const { data: listing, isLoading } = useQuery({
    queryKey: ["marketplace_listing", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!slug,
  });

  const listingId = listing?.id as string | undefined;
  const { data: installs } = useInstallCountFor(listingId);
  const { data: versions } = useQuery({
    queryKey: ["listing_versions", listingId],
    queryFn: async () => {
      if (!listingId) return [];
      const { data, error } = await supabase
        .from("listing_versions")
        .select("*")
        .eq("listing_id", listingId)
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!listingId,
  });

  const { data: reviews } = useListingReviews(listingId);
  const { data: myReview } = useMyListingReview(listingId);
  const submitReview = useSubmitListingReview();
  const install = useInstallListing();

  const [rating, setRating] = useState<number>(myReview?.rating ?? 0);
  const [text, setText] = useState<string>(myReview?.review ?? "");

  const avgRating =
    reviews && reviews.length > 0
      ? reviews.reduce((s: number, r) => s + (r as { rating: number }).rating, 0) / reviews.length
      : 0;

  const latestVersion = versions?.[0]?.version ?? null;

  const handleInstall = () => {
    if (!listingId) return;
    const launchUrl =
      listing?.metadata && typeof listing.metadata === "object"
        ? ((listing.metadata as Record<string, unknown>).launch_url as string | undefined)
        : undefined;
    install.mutate(
      { listing_id: listingId, version: latestVersion },
      {
        onSuccess: () => {
          if (launchUrl) window.open(launchUrl, "_blank", "noopener,noreferrer");
        },
      }
    );
  };

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-4xl">
        <Link to="/marketplace" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="h-4 w-4 mr-1" aria-hidden="true" /> Back to marketplace
        </Link>

        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !listing ? (
          <Card className="p-10 text-center text-muted-foreground">Listing not found.</Card>
        ) : (
          <>
            <div className="flex flex-col md:flex-row items-start gap-4 mb-6">
              {listing.thumbnail ? (
                <img src={listing.thumbnail} alt="" className="h-20 w-20 rounded object-cover" />
              ) : (
                <div className="h-20 w-20 rounded bg-muted flex items-center justify-center">
                  <Package className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-3xl font-bold">{listing.name}</h1>
                  {listing.is_featured ? (
                    <Badge variant="secondary">
                      <Star className="h-3 w-3 mr-1 text-amber-500" aria-hidden="true" /> Featured
                    </Badge>
                  ) : null}
                </div>
                <div className="flex items-center gap-2 flex-wrap mt-2">
                  {listing.category && <Badge variant="secondary">{listing.category}</Badge>}
                  {(listing.tags ?? []).map((t: string) => (
                    <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                  ))}
                  {reviews && reviews.length > 0 ? (
                    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                      {avgRating.toFixed(1)} ({reviews.length})
                    </span>
                  ) : null}
                  {installs ? (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <TrendingUp className="h-3 w-3" aria-hidden="true" /> {installs} installs
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-col gap-2 shrink-0">
                <Button onClick={handleInstall} disabled={install.isPending || !user}>
                  {listing.price_cents && listing.price_cents > 0
                    ? `Install - $${(listing.price_cents / 100).toFixed(2)}`
                    : "Install (free)"}
                </Button>
                {!user ? (
                  <p className="text-xs text-muted-foreground text-center">
                    <Link to="/login" className="underline">Sign in</Link> to install
                  </p>
                ) : null}
              </div>
            </div>

            <Card className="mb-6">
              <CardContent className="p-5 whitespace-pre-wrap text-sm">
                {listing.description ?? "No description yet."}
              </CardContent>
            </Card>

            <section className="mb-8">
              <h2 className="text-lg font-semibold mb-3">Versions</h2>
              <div className="space-y-2">
                {!versions?.length ? (
                  <p className="text-sm text-muted-foreground">No versions published yet.</p>
                ) : (
                  versions.map((v: { id: string; version: string; changelog: string | null; created_at: string }) => (
                    <Card key={v.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">v{v.version}</p>
                            {v.changelog ? (
                              <p className="text-sm text-muted-foreground whitespace-pre-wrap mt-1">{v.changelog}</p>
                            ) : null}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {new Date(v.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold mb-3">Reviews</h2>

              {user ? (
                <Card className="mb-4">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">{myReview ? "Your review" : "Leave a review"}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Stars value={rating || myReview?.rating || 0} onChange={setRating} />
                      <span className="text-xs text-muted-foreground">
                        {rating || myReview?.rating || 0} / 5
                      </span>
                    </div>
                    <Textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Share how this listing worked for you..."
                      rows={3}
                    />
                    <Button
                      size="sm"
                      disabled={!listingId || (!rating && !myReview) || submitReview.isPending}
                      onClick={() => {
                        if (!listingId) return;
                        const finalRating = rating || myReview?.rating || 0;
                        if (!finalRating) return;
                        submitReview.mutate({ listing_id: listingId, rating: finalRating, review: text || null });
                      }}
                    >
                      {myReview ? "Update review" : "Submit review"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Alert className="mb-4">
                  <AlertDescription>
                    <Link to="/login" className="underline">Sign in</Link> to leave a review.
                  </AlertDescription>
                </Alert>
              )}

              {!reviews?.length ? (
                <p className="text-sm text-muted-foreground">No reviews yet. Be the first.</p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((r) => {
                    const rev = r as { id: string; rating: number; review: string | null; created_at: string; user_id: string };
                    return (
                      <Card key={rev.id}>
                        <CardContent className="p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <Stars value={rev.rating} />
                            <span className="text-xs text-muted-foreground">
                              {new Date(rev.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          {rev.review ? (
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{rev.review}</p>
                          ) : null}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
