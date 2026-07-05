import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Package } from "lucide-react";

export default function ListingDetail() {
  const { slug = "" } = useParams();

  const { data: listing, isLoading } = useQuery({
    queryKey: ["marketplace_listing", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("*")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!slug,
  });

  const { data: versions } = useQuery({
    queryKey: ["listing_versions", listing?.id],
    queryFn: async () => {
      if (!listing?.id) return [];
      const { data, error } = await supabase
        .from("listing_versions")
        .select("*")
        .eq("listing_id", listing.id)
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!listing?.id,
  });

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-4xl">
        <Link to="/marketplace" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to marketplace
        </Link>

        {isLoading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : !listing ? (
          <Card className="p-10 text-center text-muted-foreground">Listing not found.</Card>
        ) : (
          <>
            <div className="flex items-start gap-4 mb-6">
              {listing.thumbnail ? (
                <img src={listing.thumbnail} alt="" className="h-20 w-20 rounded object-cover" />
              ) : (
                <div className="h-20 w-20 rounded bg-muted flex items-center justify-center">
                  <Package className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <h1 className="text-3xl font-bold mb-1">{listing.name}</h1>
                <div className="flex items-center gap-2 flex-wrap">
                  {listing.category && <Badge variant="secondary">{listing.category}</Badge>}
                  {listing.tags?.map((t: string) => (
                    <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                  ))}
                </div>
              </div>
              <Button disabled>
                {listing.price_cents > 0
                  ? `Install - ${(listing.price_cents / 100).toFixed(2)} ${listing.currency ?? "USD"}`
                  : "Install (free)"}
              </Button>
            </div>

            <Card className="p-5 mb-6 whitespace-pre-wrap">{listing.description}</Card>

            <h2 className="text-lg font-semibold mb-3">Versions</h2>
            <div className="space-y-2">
              {!versions?.length ? (
                <p className="text-sm text-muted-foreground">No versions published yet.</p>
              ) : (
                versions.map((v: any) => (
                  <Card key={v.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">v{v.version}</p>
                        {v.changelog && (
                          <p className="text-sm text-muted-foreground whitespace-pre-wrap mt-1">
                            {v.changelog}
                          </p>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(v.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </Card>
                ))
              )}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
