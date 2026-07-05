import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Package, Star } from "lucide-react";

export default function Marketplace() {
  const { data: listings, isLoading } = useQuery({
    queryKey: ["marketplace_listings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Marketplace</h1>
          <p className="text-muted-foreground">
            Extensions, integrations, and community tools for DocTools.
          </p>
        </div>

        {isLoading ? (
          <p className="text-muted-foreground">Loading listings...</p>
        ) : !listings?.length ? (
          <Card className="p-12 text-center">
            <Package className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
            <h3 className="font-semibold mb-1">Marketplace opens soon</h3>
            <p className="text-sm text-muted-foreground">
              Developer submissions are being reviewed. Check back shortly.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {listings.map((l: any) => (
              <Link key={l.id} to={`/marketplace/${l.slug}`}>
                <Card className="p-5 hover:border-primary transition-colors h-full">
                  <div className="flex items-start gap-3 mb-3">
                    {l.thumbnail ? (
                      <img src={l.thumbnail} alt="" className="h-12 w-12 rounded object-cover" />
                    ) : (
                      <div className="h-12 w-12 rounded bg-muted flex items-center justify-center">
                        <Package className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold truncate">{l.name}</h3>
                      {l.category && (
                        <Badge variant="secondary" className="text-xs mt-1">{l.category}</Badge>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-3 mb-3">
                    {l.description}
                  </p>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">
                      {l.price_cents > 0
                        ? `${(l.price_cents / 100).toFixed(2)} ${l.currency ?? "USD"}`
                        : "Free"}
                    </span>
                    {l.tags?.length ? (
                      <span className="text-xs text-muted-foreground truncate ml-2">
                        {l.tags.slice(0, 2).join(", ")}
                      </span>
                    ) : null}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
