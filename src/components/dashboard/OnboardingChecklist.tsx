// Activation checklist shown on dashboard overview. Persists dismissal
// per-user in localStorage; steps derived from real signals when available.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, X, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

type Step = {
  id: string;
  title: string;
  body: string;
  cta: string;
  href: string;
  done: boolean;
};

export default function OnboardingChecklist() {
  const { user } = useAuth();
  const dismissKey = `onboarding-dismissed:${user?.id ?? "anon"}`;
  const [dismissed, setDismissed] = useState(false);
  const [usageCount, setUsageCount] = useState(0);
  const [hasFavorite, setHasFavorite] = useState(false);

  useEffect(() => {
    setDismissed(!!localStorage.getItem(dismissKey));
  }, [dismissKey]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ count }, { data: favs }] = await Promise.all([
        supabase.from("tool_usage").select("*", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("favorites").select("id").eq("user_id", user.id).limit(1),
      ]);
      setUsageCount(count ?? 0);
      setHasFavorite((favs ?? []).length > 0);
    })();
  }, [user]);

  const steps: Step[] = useMemo(() => [
    {
      id: "profile",
      title: "Complete your profile",
      body: "Add your name so shared links look professional.",
      cta: "Edit profile",
      href: "/dashboard/settings",
      done: !!user?.user_metadata?.full_name,
    },
    {
      id: "first-tool",
      title: "Run your first tool",
      body: "Pick a PDF or image tool | files never leave your browser.",
      cta: "Browse tools",
      href: "/tools",
      done: usageCount > 0,
    },
    {
      id: "favorite",
      title: "Save a favorite",
      body: "Star tools you use often for one-click access.",
      cta: "Find tools",
      href: "/tools",
      done: hasFavorite,
    },
    {
      id: "invite",
      title: "Invite a teammate",
      body: "Free during beta | share the workspace with anyone.",
      cta: "Send invite",
      href: "/dashboard/team",
      done: false,
    },
  ], [user, usageCount, hasFavorite]);

  const completed = steps.filter((s) => s.done).length;
  const total = steps.length;
  const pct = Math.round((completed / total) * 100);

  if (dismissed || completed === total) return null;

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-card to-card">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              Get set up | {completed} of {total} done
            </CardTitle>
            <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
          <button
            onClick={() => {
              localStorage.setItem(dismissKey, "1");
              setDismissed(true);
            }}
            aria-label="Dismiss checklist"
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {steps.map((s) => (
          <div
            key={s.id}
            className={cn(
              "flex items-center gap-3 rounded-lg border p-3 transition-colors",
              s.done ? "border-transparent bg-muted/40" : "border-border bg-background"
            )}
          >
            {s.done ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
            ) : (
              <Circle className="h-5 w-5 shrink-0 text-muted-foreground/60" />
            )}
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-sm font-medium",
                  s.done ? "text-muted-foreground line-through" : "text-foreground"
                )}
              >
                {s.title}
              </p>
              {!s.done && (
                <p className="text-xs text-muted-foreground">{s.body}</p>
              )}
            </div>
            {!s.done && (
              <Button asChild size="sm" variant="outline">
                <Link to={s.href}>{s.cta}</Link>
              </Button>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
