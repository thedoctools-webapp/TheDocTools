// Wave 6: Ratings + reviews UI for a public tool page.
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Star, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  useToolRatingSummary,
  useToolRatings,
  useMyToolRating,
  useSubmitToolRating,
  useDeleteMyRating,
} from "@/hooks/useToolDiscovery";
import { toast } from "sonner";

interface ToolRatingsProps {
  toolId: string;
  toolTitle?: string;
}

export default function ToolRatings({ toolId, toolTitle }: ToolRatingsProps) {
  const { user } = useAuth();
  const { data: summary, isLoading: summaryLoading } = useToolRatingSummary(toolId);
  const { data: reviews, isLoading: reviewsLoading } = useToolRatings(toolId);
  const { data: mine } = useMyToolRating(toolId);
  const submit = useSubmitToolRating();
  const del = useDeleteMyRating();

  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [review, setReview] = useState("");

  const activeRating = rating || mine?.rating || 0;

  const handleSubmit = () => {
    const value = rating || mine?.rating || 0;
    if (value < 1 || value > 5) {
      toast.error("Please select a rating.");
      return;
    }
    submit.mutate(
      { tool_id: toolId, rating: value, review: review.trim() || mine?.review || null },
      {
        onSuccess: () => {
          toast.success("Thanks for your feedback.");
          setRating(0);
          setReview("");
        },
        onError: (e: unknown) => {
          const msg = e instanceof Error ? e.message : "Could not save rating.";
          toast.error(msg);
        },
      },
    );
  };

  return (
    <section aria-labelledby="tool-ratings-heading" className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle id="tool-ratings-heading" className="text-lg">
            Ratings & Reviews
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {summaryLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <div className="flex flex-col md:flex-row gap-6 items-start">
              <div className="text-center md:text-left">
                <div className="text-4xl font-semibold">
                  {summary?.average ? summary.average.toFixed(1) : "-"}
                </div>
                <StarDisplay value={summary?.average ?? 0} size="md" />
                <div className="text-xs text-muted-foreground mt-1">
                  {summary?.count ?? 0} review{summary?.count === 1 ? "" : "s"}
                </div>
              </div>
              <div className="flex-1 w-full space-y-1">
                {([5, 4, 3, 2, 1] as const).map((stars) => {
                  const count = summary?.distribution[stars] ?? 0;
                  const pct = summary?.count ? (count / summary.count) * 100 : 0;
                  return (
                    <div key={stars} className="flex items-center gap-2 text-xs">
                      <span className="w-6 text-muted-foreground">{stars}★</span>
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${pct}%` }}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="w-8 text-right text-muted-foreground">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Submit form */}
          {user ? (
            <div className="border-t pt-4 space-y-3">
              <h3 className="font-medium text-sm">
                {mine ? "Update your review" : `Rate ${toolTitle ?? "this tool"}`}
              </h3>
              <div
                className="flex items-center gap-1"
                onMouseLeave={() => setHover(0)}
                role="radiogroup"
                aria-label="Your rating"
              >
                {[1, 2, 3, 4, 5].map((n) => {
                  const filled = (hover || activeRating) >= n;
                  return (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={activeRating === n}
                      aria-label={`${n} star${n === 1 ? "" : "s"}`}
                      onMouseEnter={() => setHover(n)}
                      onClick={() => setRating(n)}
                      className="p-1 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          filled ? "fill-amber-400 text-amber-400" : "text-muted-foreground"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <Textarea
                placeholder={mine?.review ?? "Share what worked well (optional)"}
                value={review}
                onChange={(e) => setReview(e.target.value)}
                maxLength={2000}
                rows={3}
              />
              <div className="flex items-center justify-between">
                <Button onClick={handleSubmit} disabled={submit.isPending}>
                  {submit.isPending ? "Saving..." : mine ? "Update" : "Submit"}
                </Button>
                {mine && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      del.mutate(toolId, {
                        onSuccess: () => toast.success("Your review has been removed."),
                      })
                    }
                    disabled={del.isPending}
                  >
                    <Trash2 className="h-4 w-4 mr-1" /> Remove
                  </Button>
                )}
              </div>
              {mine && mine.status !== "approved" && (
                <Alert>
                  <AlertDescription className="text-xs">
                    Your review is {mine.status} and will appear once approved.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          ) : (
            <Alert>
              <AlertDescription>Sign in to leave a rating and review.</AlertDescription>
            </Alert>
          )}

          {/* Review list */}
          <div className="border-t pt-4 space-y-3">
            <h3 className="font-medium text-sm">Recent reviews</h3>
            {reviewsLoading && <Skeleton className="h-16 w-full" />}
            {reviews && reviews.length === 0 && (
              <p className="text-sm text-muted-foreground">No reviews yet. Be the first.</p>
            )}
            {reviews?.map((r) => (
              <div key={r.id} className="rounded-md border p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <StarDisplay value={r.rating} size="sm" />
                  <span className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                </div>
                {r.review && <p className="text-sm">{r.review}</p>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function StarDisplay({ value, size = "sm" }: { value: number; size?: "sm" | "md" }) {
  const cls = size === "md" ? "h-5 w-5" : "h-4 w-4";
  return (
    <div className="flex items-center gap-0.5" role="img" aria-label={`Rated ${value.toFixed(1)} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${cls} ${
            value >= n
              ? "fill-amber-400 text-amber-400"
              : value >= n - 0.5
                ? "fill-amber-400/50 text-amber-400"
                : "text-muted-foreground"
          }`}
        />
      ))}
    </div>
  );
}
