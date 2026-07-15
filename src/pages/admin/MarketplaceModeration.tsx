// Wave 9 | Marketplace admin - moderation, feature toggles, install analytics.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { usePendingListings, useModerateListing } from "@/hooks/useMarketplace";
import {
  useAllListings,
  useToggleListingFeature,
  useListingInstallCounts,
  useMarketplaceMetrics,
  useRecentInstalls,
  type ListingStatus,
} from "@/hooks/useMarketplaceAdmin";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Star, TrendingUp, Package, CheckCircle2, XCircle, Clock, ExternalLink, GitCommit } from "lucide-react";
import { useAdminListingVersions, useReviewListingVersion } from "@/hooks/useListingVersions";

const statusVariant = (s: string): "default" | "secondary" | "destructive" | "outline" => {
  if (s === "published") return "default";
  if (s === "rejected") return "destructive";
  if (s === "pending" || s === "in_review") return "secondary";
  return "outline";
};

function MetricCard({ label, value, icon: Icon }: { label: string; value: number | string; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-semibold leading-none">{value}</p>
          <p className="text-xs text-muted-foreground mt-1">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function MarketplaceModeration() {
  const { data: metrics } = useMarketplaceMetrics();
  const { data: pending, isLoading: pendingLoading } = usePendingListings();
  const [tab, setTab] = useState<"overview" | "pending" | "published" | "rejected" | "versions" | "analytics">("overview");
  const [statusFilter, setStatusFilter] = useState<ListingStatus | "all">("all");
  const [search, setSearch] = useState("");
  const { data: allListings, isLoading: allLoading } = useAllListings(statusFilter);
  const moderate = useModerateListing();
  const toggleFeature = useToggleListingFeature();
  const { data: installCounts } = useListingInstallCounts(20);
  const { data: recentInstalls } = useRecentInstalls(30);

  const filteredListings = useMemo(() => {
    const rows = allListings ?? [];
    if (!search.trim()) return rows;
    const s = search.trim().toLowerCase();
    return rows.filter((l) => l.name.toLowerCase().includes(s) || l.slug.toLowerCase().includes(s));
  }, [allListings, search]);

  const listingLookup = useMemo(() => {
    const map = new Map<string, { name: string; slug: string }>();
    for (const l of allListings ?? []) map.set(l.id, { name: l.name, slug: l.slug });
    return map;
  }, [allListings]);

  return (
    <main className="container mx-auto px-4 py-10 max-w-6xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Marketplace admin</h1>
        <p className="text-muted-foreground">
          Approve listings, curate featured picks, and monitor installs.
        </p>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
        <MetricCard label="Published" value={metrics?.published ?? "-"} icon={CheckCircle2} />
        <MetricCard label="Awaiting review" value={metrics?.pending ?? "-"} icon={Clock} />
        <MetricCard label="Rejected" value={metrics?.rejected ?? "-"} icon={XCircle} />
        <MetricCard label="Featured" value={metrics?.featured ?? "-"} icon={Star} />
        <MetricCard label="Total installs" value={metrics?.installs ?? "-"} icon={TrendingUp} />
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="mb-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="pending">
            Pending {pending?.length ? <Badge variant="secondary" className="ml-1">{pending.length}</Badge> : null}
          </TabsTrigger>
          <TabsTrigger value="published">Published</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
          <TabsTrigger value="versions">Versions</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Awaiting review</CardTitle>
              <CardDescription>Fast-track queue for the next few pending submissions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : !pending?.length ? (
                <p className="text-sm text-muted-foreground">Queue is empty.</p>
              ) : (
                pending.slice(0, 3).map((l) => (
                  <div key={l.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{l.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{l.slug}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => moderate.mutate({ id: l.id, status: "published" })}>Approve</Button>
                      <Button size="sm" variant="destructive" onClick={() => moderate.mutate({ id: l.id, status: "rejected" })}>Reject</Button>
                    </div>
                  </div>
                ))
              )}
              {pending && pending.length > 3 ? (
                <Button variant="link" className="px-0" onClick={() => setTab("pending")}>
                  View all {pending.length} pending
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top installed</CardTitle>
              <CardDescription>Listings driving the most installs.</CardDescription>
            </CardHeader>
            <CardContent>
              {!installCounts?.length ? (
                <p className="text-sm text-muted-foreground">No installs yet.</p>
              ) : (
                <div className="space-y-2">
                  {installCounts.slice(0, 8).map((row) => {
                    const l = listingLookup.get(row.listing_id);
                    return (
                      <div key={row.listing_id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="truncate">{l?.name ?? row.listing_id.slice(0, 8)}</span>
                        <Badge variant="secondary">{row.count} installs</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending" className="space-y-3">
          {pendingLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : !pending?.length ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No listings awaiting moderation.</p>
          ) : (
            pending.map((l) => (
              <Card key={l.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <CardTitle className="text-lg truncate">{l.name}</CardTitle>
                      <CardDescription className="mt-1">
                        <span className="font-mono text-xs">{l.slug}</span>
                        {l.category && <> | {l.category}</>}
                      </CardDescription>
                    </div>
                    <Badge variant={statusVariant(l.status)}>{l.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">{l.description ?? "No description provided."}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => moderate.mutate({ id: l.id, status: "published" })} disabled={moderate.isPending}>
                      Approve and publish
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => moderate.mutate({ id: l.id, status: "in_review" })} disabled={moderate.isPending}>
                      Mark in review
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => moderate.mutate({ id: l.id, status: "rejected" })} disabled={moderate.isPending}>
                      Reject
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/marketplace/${l.slug}`} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-3.5 w-3.5 mr-1" /> Preview
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="published" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="Search listings..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ListingStatus | "all")}
              className="h-9 rounded-md border bg-background px-3 text-sm"
              aria-label="Status filter"
            >
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="pending">Pending</option>
              <option value="in_review">In review</option>
              <option value="rejected">Rejected</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          {allLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <div className="rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="text-left p-3">Listing</th>
                    <th className="text-left p-3">Status</th>
                    <th className="text-left p-3">Featured</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredListings.map((l) => (
                    <tr key={l.id} className="border-t">
                      <td className="p-3">
                        <div className="font-medium truncate max-w-[280px]">{l.name}</div>
                        <div className="text-xs text-muted-foreground font-mono truncate max-w-[280px]">{l.slug}</div>
                      </td>
                      <td className="p-3">
                        <Badge variant={statusVariant(l.status)}>{l.status}</Badge>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={!!l.is_featured}
                            onCheckedChange={(v) => toggleFeature.mutate({ id: l.id, is_featured: v })}
                            aria-label="Toggle featured"
                          />
                          {l.is_featured ? <Star className="h-4 w-4 text-amber-500" /> : null}
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex gap-2">
                          {l.status !== "published" ? (
                            <Button size="sm" variant="outline" onClick={() => moderate.mutate({ id: l.id, status: "published" })}>
                              Publish
                            </Button>
                          ) : null}
                          {l.status !== "rejected" ? (
                            <Button size="sm" variant="ghost" onClick={() => moderate.mutate({ id: l.id, status: "rejected" })}>
                              Reject
                            </Button>
                          ) : null}
                          <Button size="sm" variant="ghost" asChild>
                            <Link to={`/marketplace/${l.slug}`} target="_blank" rel="noreferrer">View</Link>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredListings.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">No listings match this filter.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="rejected" className="space-y-3">
          <RejectedList onRestore={(id) => moderate.mutate({ id, status: "in_review" })} pending={moderate.isPending} />
        </TabsContent>

        <TabsContent value="versions" className="space-y-3">
          <VersionsQueue />
        </TabsContent>


        <TabsContent value="analytics" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top installed listings</CardTitle>
              <CardDescription>Ranked by cumulative install count.</CardDescription>
            </CardHeader>
            <CardContent>
              {!installCounts?.length ? (
                <p className="text-sm text-muted-foreground">No installs recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {installCounts.map((row, i) => {
                    const l = listingLookup.get(row.listing_id);
                    const max = installCounts[0]?.count || 1;
                    const pct = Math.round((row.count / max) * 100);
                    return (
                      <div key={row.listing_id} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="truncate">
                            <span className="text-muted-foreground mr-2">{i + 1}.</span>
                            {l?.name ?? <span className="font-mono text-xs">{row.listing_id.slice(0, 8)}</span>}
                          </span>
                          <span className="text-muted-foreground">{row.count}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent installs</CardTitle>
              <CardDescription>Latest activity across all workspaces.</CardDescription>
            </CardHeader>
            <CardContent>
              {!recentInstalls?.length ? (
                <p className="text-sm text-muted-foreground">No recent installs.</p>
              ) : (
                <ul className="divide-y">
                  {recentInstalls.map((r) => {
                    const l = listingLookup.get(r.listing_id);
                    return (
                      <li key={r.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="truncate">{l?.name ?? r.listing_id.slice(0, 8)}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            Workspace {r.workspace_id.slice(0, 8)}{r.version ? ` | v${r.version}` : ""}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0">
                          {new Date(r.installed_at).toLocaleString()}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}

function RejectedList({ onRestore, pending }: { onRestore: (id: string) => void; pending: boolean }) {
  const { data, isLoading } = useAllListings("rejected");
  if (isLoading) return <Skeleton className="h-32 w-full" />;
  if (!data?.length) return <p className="text-sm text-muted-foreground py-8 text-center">No rejected listings.</p>;
  return (
    <div className="space-y-3">
      {data.map((l) => (
        <Card key={l.id}>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium truncate">{l.name}</p>
              <p className="text-xs text-muted-foreground font-mono">{l.slug}</p>
            </div>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => onRestore(l.id)}>
              Move to review
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function VersionsQueue() {
  const [statusFilter, setStatusFilter] = useState<"submitted" | "in_review" | "approved" | "rejected" | "all">("submitted");
  const { data, isLoading } = useAdminListingVersions(statusFilter);
  const review = useReviewListingVersion();
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <GitCommit className="h-4 w-4 text-muted-foreground" />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="h-9 rounded-md border bg-background px-3 text-sm"
          aria-label="Version status"
        >
          <option value="submitted">Submitted</option>
          <option value="in_review">In review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="all">All</option>
        </select>
      </div>

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : !data?.length ? (
        <p className="text-sm text-muted-foreground py-8 text-center">No versions match this filter.</p>
      ) : (
        data.map((v) => {
          const listing = v.marketplace_listings;
          const notes = notesById[v.id] ?? "";
          const isPending = v.status === "submitted" || v.status === "in_review";
          return (
            <Card key={v.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-base truncate">
                      {listing?.name ?? v.listing_id.slice(0, 8)}{" "}
                      <span className="font-mono text-sm text-muted-foreground">v{v.version}</span>
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Submitted {v.submitted_at ? new Date(v.submitted_at).toLocaleString() : "|"}
                    </CardDescription>
                  </div>
                  <Badge variant={statusVariant(v.status)}>{v.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {v.changelog && (
                  <div className="rounded-md bg-muted/50 p-3 text-sm whitespace-pre-wrap">{v.changelog}</div>
                )}
                {v.review_notes && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Previous notes | </span>
                    {v.review_notes}
                  </p>
                )}
                {isPending && (
                  <>
                    <Textarea
                      rows={2}
                      placeholder="Reviewer notes (optional, shown to developer)"
                      value={notes}
                      onChange={(e) => setNotesById((m) => ({ ...m, [v.id]: e.target.value }))}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={review.isPending}
                        onClick={() => review.mutate({ id: v.id, status: "approved", notes: notes || undefined })}>
                        Approve
                      </Button>
                      <Button size="sm" variant="secondary" disabled={review.isPending}
                        onClick={() => review.mutate({ id: v.id, status: "in_review", notes: notes || undefined })}>
                        Mark in review
                      </Button>
                      <Button size="sm" variant="destructive" disabled={review.isPending}
                        onClick={() => review.mutate({ id: v.id, status: "rejected", notes: notes || undefined })}>
                        Reject
                      </Button>
                      {listing?.slug && (
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/marketplace/${listing.slug}`} target="_blank" rel="noreferrer">
                            <ExternalLink className="h-3.5 w-3.5 mr-1" /> Preview
                          </Link>
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}

