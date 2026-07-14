// Wave 21: Blog bookmarks page.
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Bookmark, BookmarkX, Clock } from "lucide-react";
import { useMyBookmarks, useToggleBookmark } from "@/hooks/useBookmarks";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";

export default function MyBookmarks() {
  const { data, isLoading } = useMyBookmarks();
  const toggle = useToggleBookmark();

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10">
      <Helmet>
        <title>Saved posts | DocTools</title>
        <meta name="description" content="Your bookmarked articles from the DocTools blog." />
      </Helmet>

      <header className="mb-8">
        <h1 className="font-heading text-3xl font-bold tracking-tight">Saved posts</h1>
        <p className="mt-2 text-muted-foreground">Articles you've bookmarked for later.</p>
      </header>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : !data || data.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bookmark className="mx-auto mb-3 h-10 w-10 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">No bookmarks yet. Save posts from the blog to read later.</p>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/blog">Browse blog</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {data.map((row) => {
            if (!row.post) return null;
            return (
              <li key={row.post_id}>
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <CardTitle className="text-lg">
                          <Link to={`/blog/${row.post.slug}`} className="hover:text-primary">
                            {row.post.title}
                          </Link>
                        </CardTitle>
                        {row.post.excerpt && (
                          <CardDescription className="mt-1 line-clamp-2">{row.post.excerpt}</CardDescription>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove bookmark"
                        onClick={() => {
                          toggle.mutate(
                            { postId: row.post_id, bookmarked: true },
                            { onSuccess: () => toast({ title: "Bookmark removed" }) },
                          );
                        }}
                      >
                        <BookmarkX className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="flex items-center gap-4 pt-0 text-xs text-muted-foreground">
                    {row.post.reading_time_min != null && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {row.post.reading_time_min} min read
                      </span>
                    )}
                    <span>Saved {new Date(row.created_at).toLocaleDateString()}</span>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
