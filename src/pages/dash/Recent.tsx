// Phase 7 | Recently used tools (last 20). Slugs and timestamps only.
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeading, EmptyState, prettySlug } from "./dashUi";

const Recent = () => {
  const { user } = useAuth();

  const { data = [] } = useQuery({
    queryKey: ["dash-recent", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("recent_tools")
        .select("tool_slug, used_at, use_count")
        .eq("user_id", user!.id)
        .order("used_at", { ascending: false })
        .limit(20);
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  return (
    <>
      <PageHeading title="Recently used" description="Your last 20 tool openings." />
      {data.length === 0 ? (
        <EmptyState title="Nothing here yet" hint="Open any tool and it will show up here." />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {data.map((r) => (
            <li key={r.tool_slug} className="flex items-center justify-between gap-3 px-4 py-3">
              <Link to={`/${r.tool_slug}`} className="truncate font-medium text-foreground hover:text-primary">
                {prettySlug(r.tool_slug)}
              </Link>
              <span className="shrink-0 text-xs text-muted-foreground">
                {new Date(r.used_at).toLocaleString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

export default Recent;
