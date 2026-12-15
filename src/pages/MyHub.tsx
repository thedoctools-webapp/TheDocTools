import { PAID_PLANS_VISIBLE } from "@/lib/paidPlans";
import { Suspense, lazy } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Heart, Clock, Star, Bell, ArrowRight, Package } from "lucide-react";
import { useFavoriteTools } from "@/hooks/useFavoriteTools";
import { useRecentTools } from "@/hooks/useRecentTools";

function useMyStats(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-hub-stats", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [reviews, unread, installs] = await Promise.all([
        supabase.from("tool_ratings").select("id", { count: "exact", head: true }).eq("user_id", userId!),
        supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId!).is("read_at", null),
        supabase.from("listing_installs").select("id", { count: "exact", head: true }).eq("installed_by", userId!),
      ]);
      return {
        reviews: reviews.count ?? 0,
        unread: unread.count ?? 0,
        installs: installs.count ?? 0,
      };
    },
    staleTime: 30_000,
  });
}

export default function MyHub() {
  const { user } = useAuth();
  const { favorites } = useFavoriteTools();
  const { recentHrefs } = useRecentTools();
  const { data: stats, isLoading } = useMyStats(user?.id);

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <Helmet>
        <title>My Hub | DocTools</title>
        <meta name="description" content="Your favorites, recent tools, reviews, and notifications in one place." />
      </Helmet>

      <div className="mb-8">
        <h1 className="text-3xl font-bold">My Hub</h1>
        <p className="text-muted-foreground mt-1">Everything you use, all in one place.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4 mb-8">
        <StatCard label="Favorites" value={favorites.length} icon={<Heart className="h-4 w-4" />} to="/discover" />
        <StatCard label="Recent tools" value={recentHrefs.length} icon={<Clock className="h-4 w-4" />} to="/history" />
        <StatCard label="Installs" value={stats?.installs ?? 0} icon={<Package className="h-4 w-4" />} to="/my/installs" loading={isLoading} />
        <StatCard label="Unread notifications" value={stats?.unread ?? 0} icon={<Bell className="h-4 w-4" />} to="/notifications" loading={isLoading} tone={stats && stats.unread > 0 ? "accent" : "default"} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2"><Heart className="h-4 w-4" /> Favorites</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link to="/discover">Discover more <ArrowRight className="h-4 w-4 ml-1" /></Link></Button>
          </CardHeader>
          <CardContent>
            {favorites.length === 0 ? (
              <p className="text-sm text-muted-foreground">No favorites yet. Tap the heart on any tool.</p>
            ) : (
              <ul className="space-y-2">
                {favorites.slice(0, 6).map((slug) => (
                  <li key={slug}>
                    <Link to={slug} className="text-sm hover:underline text-primary">{slug}</Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2"><Clock className="h-4 w-4" /> Recent</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link to="/history">Full history <ArrowRight className="h-4 w-4 ml-1" /></Link></Button>
          </CardHeader>
          <CardContent>
            {recentHrefs.length === 0 ? (
              <p className="text-sm text-muted-foreground">Use a tool and it appears here.</p>
            ) : (
              <ul className="space-y-2">
                {recentHrefs.slice(0, 6).map((slug) => (
                  <li key={slug}>
                    <Link to={slug} className="text-sm hover:underline text-primary">{slug}</Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Package className="h-4 w-4" /> Quick links</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm"><Link to="/marketplace">Marketplace</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/my/reviews">My reviews</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/my/bookmarks">Saved posts</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/profile">Profile settings</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/discover">Discover tools</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/workspace">Workspace</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/my/api-keys">API keys</Link></Button>
            {PAID_PLANS_VISIBLE && <Button asChild variant="outline" size="sm"><Link to="/my/workspace-billing">Workspace billing</Link></Button>}
            <Button asChild variant="outline" size="sm"><Link to="/my/listings">My listings</Link></Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  label, value, icon, to, loading, tone = "default",
}: {
  label: string; value: number; icon: React.ReactNode; to: string; loading?: boolean; tone?: "default" | "accent";
}) {
  return (
    <Link to={to} className="block group">
      <Card className={`transition-colors group-hover:border-primary ${tone === "accent" ? "border-primary/60" : ""}`}>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className={tone === "accent" ? "text-primary" : "text-muted-foreground"}>{icon}</span>
          </div>
          {loading ? <Skeleton className="h-8 w-16" /> : (
            <div className="text-2xl font-bold">{value.toLocaleString()}</div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
