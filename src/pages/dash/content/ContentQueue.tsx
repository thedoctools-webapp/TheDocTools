// Phase 4/5 | Cross-role review queue: everything sitting in review.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/usePermissions";
import { PageHeading, Panel, EmptyState } from "../dashUi";

const ContentQueue = () => {
  const qc = useQueryClient();
  const { can } = usePermissions();
  const canPublish = can("content.publish");

  const { data } = useQuery({
    queryKey: ["content-queue"],
    queryFn: async () => {
      const [tc, posts] = await Promise.all([
        supabase
          .from("tool_content")
          .select("id, tool_id, status, updated_at")
          .eq("status", "in_review")
          .order("updated_at", { ascending: false }),
        supabase
          .from("blog_posts")
          .select("id, title, status, updated_at")
          .eq("status", "in_review")
          .order("updated_at", { ascending: false }),
      ]);
      return { toolContent: tc.data ?? [], posts: posts.data ?? [] };
    },
  });

  const decide = async (
    table: "tool_content" | "blog_posts",
    id: string,
    status: "published" | "draft",
  ) => {
    const patch: Record<string, unknown> = { status };
    if (status === "published") patch.published_at = new Date().toISOString();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).from(table).update(patch).eq("id", id);
    if (error) {
      toast.error("Could not update", { description: error.message });
      return;
    }
    await supabase.rpc("log_audit", {
      _action: `content.${status === "published" ? "approve" : "reject"}`,
      _entity_type: table,
      _entity_id: id,
      _diff: { status } as never,
    });
    toast.success(status === "published" ? "Approved and published" : "Sent back to draft");
    qc.invalidateQueries({ queryKey: ["content-queue"] });
  };

  const empty = (data?.toolContent.length ?? 0) + (data?.posts.length ?? 0) === 0;

  return (
    <>
      <PageHeading title="Approval queue" description="Everything waiting on a review decision." />
      {empty ? (
        <EmptyState title="Nothing waiting" hint="Submitted content appears here." />
      ) : (
        <div className="grid gap-4">
          <Panel title="Tool content">
            {data!.toolContent.length === 0 ? (
              <EmptyState title="Nothing waiting" />
            ) : (
              <ul className="divide-y">
                {data!.toolContent.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="truncate text-sm text-foreground">{r.tool_id}</span>
                    {canPublish && (
                      <span className="flex gap-2">
                        <Button size="sm" onClick={() => decide("tool_content", r.id, "published")}>
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => decide("tool_content", r.id, "draft")}
                        >
                          Reject
                        </Button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Blog posts">
            {data!.posts.length === 0 ? (
              <EmptyState title="Nothing waiting" />
            ) : (
              <ul className="divide-y">
                {data!.posts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="truncate text-sm text-foreground">{p.title}</span>
                    {canPublish && (
                      <span className="flex gap-2">
                        <Button size="sm" onClick={() => decide("blog_posts", p.id, "published")}>
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => decide("blog_posts", p.id, "draft")}
                        >
                          Reject
                        </Button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </>
  );
};

export default ContentQueue;
