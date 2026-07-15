import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, ArrowRight, ExternalLink } from "lucide-react";

interface InstallRow {
  id: string;
  installed_at: string;
  version: string | null;
  workspace_id: string;
  listing: {
    id: string;
    slug: string;
    name: string;
    tagline: string | null;
    icon_url: string | null;
    status: string;
  } | null;
}

function useMyInstalls(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-installs", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listing_installs")
        .select("id, installed_at, version, workspace_id, listing:marketplace_listings(id, slug, name, tagline, icon_url, status)")
        .eq("installed_by", userId!)
        .order("installed_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as InstallRow[];
    },
  });
}

export default function MyInstalls() {
  const { user } = useAuth();
  const { data: installs, isLoading } = useMyInstalls(user?.id);

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <Helmet>
        <title>My Installs | DocTools</title>
        <meta name="description" content="Marketplace listings you have installed to your workspaces." />
      </Helmet>

      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Package className="h-7 w-7" aria-hidden="true" /> My Installs
          </h1>
          <p className="text-muted-foreground mt-1">Marketplace listings you have added to a workspace.</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/marketplace">Browse marketplace <ArrowRight className="h-4 w-4 ml-1" aria-hidden="true" /></Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : !installs || installs.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Package className="h-10 w-10 mx-auto text-muted-foreground mb-3" aria-hidden="true" />
            <p className="text-sm text-muted-foreground mb-4">No installs yet.</p>
            <Button asChild size="sm"><Link to="/marketplace">Browse the marketplace</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {installs.map((inst) => (
            <Card key={inst.id} className="hover:border-primary transition-colors">
              <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                {inst.listing?.icon_url ? (
                  <img
                    src={inst.listing.icon_url}
                    alt=""
                    className="h-10 w-10 rounded-md object-cover shrink-0"
                    loading="lazy"
                  />
                ) : (
                  <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center shrink-0">
                    <Package className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-base truncate">
                    {inst.listing?.name ?? "Removed listing"}
                  </CardTitle>
                  {inst.listing?.tagline && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{inst.listing.tagline}</p>
                  )}
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between pt-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {inst.version && <Badge variant="secondary">v{inst.version}</Badge>}
                  <span className="text-xs text-muted-foreground">
                    Installed {formatDistanceToNow(new Date(inst.installed_at), { addSuffix: true })}
                  </span>
                </div>
                {inst.listing?.slug && (
                  <Button asChild variant="ghost" size="sm">
                    <Link to={`/marketplace/${inst.listing.slug}`}>
                      Open <ExternalLink className="h-3.5 w-3.5 ml-1" aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
