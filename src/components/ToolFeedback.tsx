import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import ToolRatings from "./ToolRatings";

/**
 * Auto-mounted feedback block for tool pages. Resolves the tool by the current
 * URL slug (last non-empty path segment). Renders nothing when no matching
 * tool row exists in the catalog | keeps unpublished tools clean.
 */
export default function ToolFeedback({ slug: slugProp }: { slug?: string }) {
  const { pathname } = useLocation();
  const routeSlug = slugProp ?? pathname.split("/").filter(Boolean).pop() ?? "";

  const { data: tool } = useQuery({
    queryKey: ["tool-by-slug", routeSlug],
    queryFn: async () => {
      if (!routeSlug) return null;
      const { data, error } = await supabase
        .from("tools")
        .select("id, slug, name, status")
        .eq("slug", routeSlug)
        .maybeSingle();
      if (error) return null;
      return data;
    },
    enabled: !!routeSlug,
    staleTime: 5 * 60 * 1000,
  });

  if (!tool?.id) return null;

  return (
    <section aria-labelledby="tool-feedback" className="mt-12 border-t pt-8">
      <h2 id="tool-feedback" className="mb-4 font-display text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Ratings and reviews
      </h2>
      <ToolRatings toolId={tool.id} />
    </section>
  );
}
