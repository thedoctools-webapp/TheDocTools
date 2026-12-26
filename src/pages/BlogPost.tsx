import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import EditorialMarkdown from "@/components/EditorialMarkdown";
import { contentHead, type PublishedArticle } from "@/seo/publishedContent";
import EditorialAdSlot from "@/components/EditorialAdSlot";

const BlogPost = () => {
  const { slug = "" } = useParams();
  const { data: post, isLoading } = useQuery({
    queryKey: ["cms.blog.post", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("slug, title, excerpt, body_mdx, published_at, updated_at, reading_time_min, seo_title, seo_description, og_image, cover_image, author:blog_authors(name), category:blog_categories(name)")
        .eq("slug", slug).eq("status", "published").is("deleted_at", null).or(`published_at.is.null,published_at.lte.${new Date().toISOString()}`).maybeSingle();
      if (error) throw error;
      return data as unknown as PublishedArticle | null;
    },
    staleTime: 5 * 60_000,
  });

  const head = post ? contentHead(post) : null;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={head?.title ?? "Blog | DocTools"} description={head?.description ?? "Guides for DocTools."} canonical={head?.canonical} ogImage={head?.ogImage} jsonLd={head?.jsonLd} noindex={!isLoading && !post} />
      <Header />
      <main className="flex-1">
        <article className="container max-w-3xl py-10 md:py-16">
          <Button asChild variant="ghost" className="-ml-3 mb-6 min-h-11">
            <Link to="/blog"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All articles</Link>
          </Button>
          {isLoading ? (
            <div className="space-y-4"><Skeleton className="h-10 w-3/4" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-64 w-full" /></div>
          ) : !post ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <h1 className="font-display text-2xl font-bold text-foreground">Article not found</h1>
              <p className="mt-2 text-muted-foreground">It may have moved or been unpublished.</p>
              <Button asChild className="mt-6 min-h-11"><Link to="/blog">Back to the blog</Link></Button>
            </div>
          ) : (
            <>
              <header>
                {post.category?.name && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{post.category.name}</p>}
                <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-foreground md:text-4xl">{post.title}</h1>
                {post.author?.name && <p className="mt-2 text-sm text-muted-foreground">By {post.author.name}</p>}
                <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  {post.published_at && <time dateTime={post.published_at}>{new Date(post.published_at).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</time>}
                  {post.reading_time_min && <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" />{post.reading_time_min} min read</span>}
                </p>
              </header>
              <div className="mt-6 text-base leading-7 text-muted-foreground">
                <EditorialAdSlot path={`/blog/${post.slug}`} placement="top" published />
                <EditorialMarkdown source={post.body_mdx ?? ""} />
                <EditorialAdSlot path={`/blog/${post.slug}`} placement="bottom" published />
              </div>
            </>
          )}
        </article>
      </main>
      <Footer />
    </div>
  );
};

export default BlogPost;
