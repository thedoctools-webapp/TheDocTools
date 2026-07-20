import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Trophy, Medal, Award, Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router-dom";

interface LeaderboardRow {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  points: number;
  trust_level: number;
  badge_count: number;
  rank: number;
}

const TRUST_LABEL: Record<number, string> = {
  0: "Newcomer",
  1: "Member",
  2: "Regular",
  3: "Trusted",
  4: "Leader",
};

function rankIcon(rank: number) {
  if (rank === 1) return <Trophy className="h-5 w-5 text-yellow-500" />;
  if (rank === 2) return <Medal className="h-5 w-5 text-slate-300" />;
  if (rank === 3) return <Award className="h-5 w-5 text-amber-700" />;
  return <span className="text-muted-foreground text-sm font-mono w-5 text-center">{rank}</span>;
}

export default function Leaderboard() {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await (supabase as any).rpc("get_community_leaderboard", { _limit: 50 });
      if (cancelled) return;
      if (error) setError(error.message);
      else setRows((data as LeaderboardRow[]) ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Community Leaderboard</h1>
        <p className="text-muted-foreground">
          Top contributors ranked by reputation earned across forum threads, posts, and votes.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Star className="h-5 w-5 text-primary" />
            Top members
          </CardTitle>
          <Link to="/community" className="text-sm text-primary hover:underline">
            Back to forums
          </Link>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : error ? (
            <p className="text-sm text-destructive">Failed to load leaderboard: {error}</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No contributors yet. Be the first to post!</p>
          ) : (
            <div className="divide-y divide-border">
              {rows.map((row) => (
                <div key={row.user_id} className="flex items-center gap-4 py-3">
                  <div className="w-8 flex items-center justify-center">{rankIcon(row.rank)}</div>
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={row.avatar_url ?? undefined} alt={row.full_name ?? ""} />
                    <AvatarFallback>
                      {(row.full_name ?? "?").slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">
                      {row.full_name || "Anonymous member"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {TRUST_LABEL[row.trust_level] ?? `Level ${row.trust_level}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {row.badge_count > 0 && (
                      <Badge variant="secondary" className="gap-1">
                        <Award className="h-3 w-3" />
                        {row.badge_count}
                      </Badge>
                    )}
                    <div className="text-right">
                      <div className="font-semibold">{row.points.toLocaleString()}</div>
                      <div className="text-xs text-muted-foreground">points</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
