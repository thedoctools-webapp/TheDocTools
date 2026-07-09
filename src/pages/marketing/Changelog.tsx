// P22: Changelog is now DB-backed. Falls back to a static seed while the table is empty
// so the marketing page never shows an empty state during rollout.
import { useMemo } from "react";
import MarketingPage from "@/components/marketing/MarketingPage";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublishedChangelog, type ChangelogEntry } from "@/hooks/useChangelog";

const seedReleases: ChangelogEntry[] = [
  {
    id: "seed-1",
    version: "v1.4.0",
    title: "2026 redesign and mega menu",
    tag: "Feature",
    items: [
      "New brand system with two-color light/dark theme",
      "Mega menu navigation with category browsing",
      "Command palette (Cmd + K) search across all 380+ tools",
      "Mobile-first navigation sheet with category accordion",
    ],
    body_mdx: null,
    status: "published",
    released_at: "2026-06-12T00:00:00Z",
    sort_order: 0,
    created_at: "",
    updated_at: "",
  },
  {
    id: "seed-2",
    version: "v1.3.0",
    title: "Playground tools expansion",
    tag: "Feature",
    items: ["15 new CSS and design playgrounds", "Bezier easing visualizer", "WCAG color pair checker"],
    body_mdx: null,
    status: "published",
    released_at: "2026-05-28T00:00:00Z",
    sort_order: 0,
    created_at: "",
    updated_at: "",
  },
  {
    id: "seed-3",
    version: "v1.2.1",
    title: "PDF compression accuracy",
    tag: "Fix",
    items: ["Better image down-sampling preserves text crispness", "Fixed memory leak on large multi-file batches"],
    body_mdx: null,
    status: "published",
    released_at: "2026-05-10T00:00:00Z",
    sort_order: 0,
    created_at: "",
    updated_at: "",
  },
];

const tagColors: Record<string, string> = {
  Feature: "bg-primary/10 text-primary",
  Fix: "bg-emerald-500/10 text-emerald-500",
  Security: "bg-amber-500/10 text-amber-500",
  Improvement: "bg-sky-500/10 text-sky-500",
  Breaking: "bg-destructive/10 text-destructive",
};

function formatDate(iso: string | null): string {
  if (!iso) return "Unreleased";
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

export default function Changelog() {
  const { data, isLoading } = usePublishedChangelog();
  const releases = useMemo<ChangelogEntry[]>(() => {
    if (isLoading) return [];
    return data && data.length > 0 ? data : seedReleases;
  }, [data, isLoading]);

  return (
    <MarketingPage
      title="Changelog | DocTools"
      description="New tools, improvements and fixes shipped to DocTools. Stay up to date with the latest releases."
      eyebrow="What's new"
      heading="Changelog"
      subheading="Every meaningful change to DocTools, in one place."
    >
      <div className="space-y-10">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-2xl" />)
          : releases.map((r) => (
              <article key={r.id} className="rounded-2xl border bg-card p-6 md:p-8">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-foreground">{r.version}</span>
                  <span className="text-sm text-muted-foreground">{formatDate(r.released_at)}</span>
                  <Badge variant="secondary" className={tagColors[r.tag] ?? ""}>{r.tag}</Badge>
                </div>
                <h2 className="mt-3 font-display text-xl font-semibold">{r.title}</h2>
                {r.items.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {r.items.map((i, idx) => (
                      <li key={idx} className="flex gap-2 text-sm text-muted-foreground">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        <span>{i}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {r.body_mdx && (
                  <p className="mt-4 whitespace-pre-wrap text-sm text-muted-foreground">{r.body_mdx}</p>
                )}
              </article>
            ))}
      </div>
    </MarketingPage>
  );
}
