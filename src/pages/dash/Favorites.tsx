// Phase 7 | Favourites, synced from the database once signed in.
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeading, EmptyState, prettySlug } from "./dashUi";

const Favorites = () => {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data = [], isLoading } = useQuery({
    queryKey: ["dash-favorites", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("favorites")
        .select("tool_slug, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  const remove = useMutation({
    mutationFn: async (slug: string) => {
      await supabase.from("favorites").delete().eq("user_id", user!.id).eq("tool_slug", slug);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dash-favorites", user?.id] }),
  });

  return (
    <>
      <PageHeading title="Favourites" description="Saved tools, synced to your account." />
      {isLoading ? null : data.length === 0 ? (
        <EmptyState title="No favourites yet" hint="Tap the star on any tool card to save it." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((f) => (
            <li
              key={f.tool_slug}
              className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4"
            >
              <Link to={`/${f.tool_slug}`} className="min-w-0 truncate font-medium text-foreground hover:text-primary">
                {prettySlug(f.tool_slug)}
              </Link>
              <Button
                variant="ghost"
                size="icon"
                className="min-h-11 min-w-11"
                aria-label={`Remove ${prettySlug(f.tool_slug)} from favourites`}
                onClick={() => remove.mutate(f.tool_slug)}
              >
                <Star className="h-4 w-4 fill-current text-primary" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

export default Favorites;
