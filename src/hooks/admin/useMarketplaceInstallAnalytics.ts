import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ListingInstallRow {
  listing_id: string;
  title: string;
  slug: string;
  installs: number;
  unique_workspaces: number;
}

export function useMarketplaceInstallAnalytics(days = 30) {
  return useQuery({
    queryKey: ["admin", "marketplace-installs", days],
    queryFn: async () => {
      const since = new Date(Date.now() - days * 86400_000).toISOString();
      const { data, error } = await supabase
        .from("listing_installs")
        .select("listing_id, workspace_id, installed_at, marketplace_listings(title,slug)")
        .gte("installed_at", since)
        .order("installed_at", { ascending: false })
        .limit(5000);
      if (error) throw error;

      const rows = (data ?? []) as any[];
      const byListing = new Map<string, ListingInstallRow & { _ws: Set<string> }>();
      const byDay = new Map<string, { day: string; installs: number }>();

      for (const r of rows) {
        const day = (r.installed_at as string).slice(0, 10);
        const d = byDay.get(day) ?? { day, installs: 0 };
        d.installs += 1;
        byDay.set(day, d);

        const key = r.listing_id;
        const cur = byListing.get(key) ?? {
          listing_id: key,
          title: r.marketplace_listings?.title ?? "Unknown",
          slug: r.marketplace_listings?.slug ?? "",
          installs: 0,
          unique_workspaces: 0,
          _ws: new Set<string>(),
        };
        cur.installs += 1;
        if (r.workspace_id) cur._ws.add(r.workspace_id);
        byListing.set(key, cur);
      }

      const listings: ListingInstallRow[] = Array.from(byListing.values()).map((v) => ({
        listing_id: v.listing_id,
        title: v.title,
        slug: v.slug,
        installs: v.installs,
        unique_workspaces: v._ws.size,
      })).sort((a, b) => b.installs - a.installs);

      const timeseries = Array.from(byDay.values()).sort((a, b) => a.day.localeCompare(b.day));

      return {
        totals: { installs: rows.length, listings: listings.length },
        listings,
        timeseries,
      };
    },
    staleTime: 60_000,
  });
}
