import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Award } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

type EarnedBadge = {
  awarded_at: string;
  badges: { slug: string; name: string; description: string | null; icon: string | null; tier: string } | null;
};

const tierClass: Record<string, string> = {
  bronze: "bg-amber-700/20 text-amber-500 border-amber-700/40",
  silver: "bg-slate-400/20 text-slate-300 border-slate-400/40",
  gold: "bg-yellow-500/20 text-yellow-400 border-yellow-500/40",
  platinum: "bg-cyan-400/20 text-cyan-300 border-cyan-400/40",
};

export default function MyBadges() {
  const { user } = useAuth();
  const [rows, setRows] = useState<EarnedBadge[]>([]);
  const [points, setPoints] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [b, r] = await Promise.all([
        supabase
          .from("user_badges")
          .select("awarded_at, badges(slug,name,description,icon,tier)")
          .eq("user_id", user.id)
          .order("awarded_at", { ascending: false }),
        supabase.from("user_reputation").select("points").eq("user_id", user.id).maybeSingle(),
      ]);
      if (b.data) setRows(b.data as EarnedBadge[]);
      if (r.data) setPoints(r.data.points ?? 0);
    })();
  }, [user]);

  const thresholds = [
    { slug: "rep-bronze", name: "Contributor", points: 50 },
    { slug: "rep-silver", name: "Trusted Member", points: 250 },
    { slug: "rep-gold", name: "Community Leader", points: 1000 },
    { slug: "rep-platinum", name: "Legend", points: 5000 },
  ];
  const next = thresholds.find((t) => points < t.points);

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Award className="h-4 w-4" /> My badges
        </CardTitle>
        <CardDescription>
          {points} reputation points{next ? ` | ${next.points - points} to ${next.name}` : " | all tiers earned"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No badges yet. Contribute to the community to earn your first badge.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {rows.map((r) => r.badges && (
              <Badge key={r.badges.slug} variant="outline" className={tierClass[r.badges.tier] ?? ""}>
                <span className="mr-1">{r.badges.icon}</span>
                {r.badges.name}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
