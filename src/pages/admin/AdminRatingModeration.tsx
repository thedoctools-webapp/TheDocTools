import { useState } from "react";
import { useRatingModerationQueue, useModerateRating } from "@/hooks/admin/useRatingModeration";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Star, Check, X, Loader2 } from "lucide-react";

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${i <= n ? "fill-primary text-primary" : "text-muted-foreground/40"}`}
        />
      ))}
    </span>
  );
}

function Queue({ status }: { status: "pending" | "approved" | "rejected" }) {
  const { data, isLoading } = useRatingModerationQueue(status);
  const moderate = useModerateRating();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading...
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          No {status} ratings.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((r) => (
        <Card key={r.id}>
          <CardContent className="pt-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Stars n={r.rating} />
                  <Badge variant="outline" className="text-xs">
                    {r.status}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground mb-2">
                  Tool: <code>{r.tool_id.slice(0, 8)}</code> | User:{" "}
                  <code>{r.user_id.slice(0, 8)}</code>
                </div>
                {r.review && (
                  <p className="text-sm whitespace-pre-wrap break-words">{r.review}</p>
                )}
              </div>
              {status === "pending" && (
                <div className="flex gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="default"
                    disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ id: r.id, status: "approved" })}
                  >
                    <Check className="mr-1 h-4 w-4" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ id: r.id, status: "rejected" })}
                  >
                    <X className="mr-1 h-4 w-4" /> Reject
                  </Button>
                </div>
              )}
              {status !== "pending" && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={moderate.isPending}
                  onClick={() =>
                    moderate.mutate({
                      id: r.id,
                      status: status === "approved" ? "rejected" : "approved",
                    })
                  }
                >
                  Move to {status === "approved" ? "rejected" : "approved"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function AdminRatingModeration() {
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">("pending");
  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Rating Moderation</h1>
        <p className="text-sm text-muted-foreground">
          Review, approve, or reject tool ratings and reviews submitted by users.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Moderation Queue</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
            <TabsList>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="approved">Approved</TabsTrigger>
              <TabsTrigger value="rejected">Rejected</TabsTrigger>
            </TabsList>
            <TabsContent value="pending" className="mt-4">
              <Queue status="pending" />
            </TabsContent>
            <TabsContent value="approved" className="mt-4">
              <Queue status="approved" />
            </TabsContent>
            <TabsContent value="rejected" className="mt-4">
              <Queue status="rejected" />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
