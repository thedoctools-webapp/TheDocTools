import { Helmet } from "react-helmet-async";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Award, Star, Sparkles, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PublicProfile {
  profile: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    bio: string | null;
    created_at: string;
  };
  reputation: { points: number; trust_level: number };
  badges: Array<{
    slug: string;
    name: string;
    description: string | null;
    icon: string | null;
    tier: string | null;
    awarded_at: string;
  }>;
}

function usePublicProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ["public-profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_public_profile", { _user_id: userId! });
      if (error) throw error;
      return data as unknown as PublicProfile | null;
    },
  });
}

function useRecentReviews(userId: string | undefined) {
  return useQuery({
    queryKey: ["public-profile-reviews", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tool_ratings")
        .select("id, rating, review, created_at, tool:tools(slug, name)")
        .eq("user_id", userId!)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []) as unknown as Array<{
        id: string;
        rating: number;
        review: string | null;
        created_at: string;
        tool: { slug: string; name: string } | null;
      }>;
    },
  });
}

function initials(name?: string | null) {
  if (!name) return "?";
  return name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export default function PublicProfile() {
  const { userId } = useParams<{ userId: string }>();
  const { data, isLoading } = usePublicProfile(userId);
  const { data: reviews, isLoading: reviewsLoading } = useRecentReviews(userId);

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl space-y-6">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!data?.profile) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-2xl text-center">
        <Helmet><title>Profile not found | DocTools</title></Helmet>
        <h1 className="text-2xl font-bold mb-2">Profile not found</h1>
        <p className="text-muted-foreground mb-4">This user does not exist or has removed their profile.</p>
        <Button asChild variant="outline"><Link to="/community"><ArrowLeft className="h-4 w-4 mr-1" aria-hidden="true" /> Back to community</Link></Button>
      </div>
    );
  }

  const p = data.profile;
  const displayName = p.full_name || "Member";

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Helmet>
        <title>{displayName} | DocTools</title>
        <meta name="description" content={p.bio ?? `${displayName} on DocTools.`} />
      </Helmet>

      <Card className="mb-6">
        <CardContent className="pt-6 flex flex-col sm:flex-row gap-4 items-start">
          <Avatar className="h-20 w-20">
            <AvatarImage src={p.avatar_url ?? undefined} alt="" />
            <AvatarFallback>{initials(p.full_name)}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold">{displayName}</h1>
            <p className="text-sm text-muted-foreground">
              Member since {new Date(p.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </p>
            {p.bio && <p className="mt-3 text-sm leading-relaxed">{p.bio}</p>}
            <div className="flex flex-wrap gap-2 mt-4">
              <Badge variant="secondary" className="gap-1">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {data.reputation.points.toLocaleString()} points
              </Badge>
              <Badge variant="outline">Trust level {data.reputation.trust_level}</Badge>
              {data.badges.length > 0 && (
                <Badge variant="outline" className="gap-1">
                  <Award className="h-3 w-3" aria-hidden="true" />
                  {data.badges.length} badge{data.badges.length === 1 ? "" : "s"}
                </Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {data.badges.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg"><Award className="h-4 w-4" aria-hidden="true" /> Badges</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {data.badges.map((b) => (
                <div key={b.slug} className="flex gap-3 items-start p-3 rounded-md border">
                  <div className="text-2xl leading-none">{b.icon ?? "🏆"}</div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{b.name}</p>
                    {b.description && <p className="text-xs text-muted-foreground line-clamp-2">{b.description}</p>}
                    {b.tier && <Badge variant="secondary" className="mt-1 text-[10px] uppercase">{b.tier}</Badge>}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg"><Star className="h-4 w-4" aria-hidden="true" /> Recent reviews</CardTitle>
        </CardHeader>
        <CardContent>
          {reviewsLoading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : !reviews || reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">No public reviews yet.</p>
          ) : (
            <ul className="space-y-4">
              {reviews.map((r) => (
                <li key={r.id} className="border-b last:border-b-0 pb-3 last:pb-0">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="flex" aria-label={`${r.rating} out of 5`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`h-3.5 w-3.5 ${i < r.rating ? "fill-primary text-primary" : "text-muted-foreground/40"}`} aria-hidden="true" />
                      ))}
                    </div>
                    {r.tool && (
                      <Link to={`/tools/${r.tool.slug}`} className="text-sm font-medium hover:underline">{r.tool.name}</Link>
                    )}
                    <span className="text-xs text-muted-foreground ml-auto">
                      {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                    </span>
                  </div>
                  {r.review && <p className="text-sm text-muted-foreground leading-relaxed">{r.review}</p>}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
