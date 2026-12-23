import { Fragment, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { SITE_ORIGIN } from "@/lib/seoConfig";

interface PostRow {
  slug: string; title: string; excerpt: string | null; body_mdx: string | null;
  published_at: string | null; updated_at: string; reading_time_min: number | null;
  seo_title: string | null; seo_description: string | null;
  category: { name: string } | null;
}

// Minimal, safe markdown renderer (no HTML injection): headings, lists,
// tables, paragraphs, **bold** and [links](/path).
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const rx = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0; let m: RegExpExecArray | null; let i = 0;
  while ((m = rx.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={`${key}-${i++}`} className="font-semibold text-foreground">{m[1]}</strong>);
    else {
      const href = m[3];
      out.push(href.startsWith("/")
        ? <Link key={`${key}-${i++}`} to={href} className="font-medium text-primary underline underline-offset-4">{m[2]}</Link>
        : <a key={`${key}-${i++}`} href={href} rel="noopener noreferrer" target="_blank" className="font-medium text-primary underline underline-offset-4">{m[2]}</a>);
    }
    last = rx.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Markdown({ source }: { source: string }) {
  const blocks = source.trim().split(/\n{2,}/);
  return (
    <>
      {blocks.map((b, bi) => {
        const lines = b.split("\n");
        const k = `b${bi}`;
        if (b.startsWith("## ")) return <h2 key={k} className="mt-10 font-display text-2xl font-bold text-foreground">{inline(b.slice(3), k)}</h2>;
        if (b.startsWith("### ")) return <h3 key={k} className="mt-8 text-xl font-semibold text-foreground">{inline(b.slice(4), k)}</h3>;
        if (lines.every((l) => /^- /.test(l)))
          return <ul key={k} className="mt-4 list-disc space-y-2 pl-6">{lines.map((l, i) => <li key={i}>{inline(l.slice(2), `${k}-${i}`)}</li>)}</ul>;
        if (lines.every((l) => /^\d+\. /.test(l)))
          return <ol key={k} className="mt-4 list-decimal space-y-2 pl-6">{lines.map((l, i) => <li key={i}>{inline(l.replace(/^\d+\. /, ""), `${k}-${i}`)}</li>)}</ol>;
        if (lines.length >= 2 && lines.every((l) => l.startsWith("|"))) {
          const cells = (l: string) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
          const [head, , ...body] = lines;
          return (
            <div key={k} className="mt-6 overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border bg-muted">{cells(head).map((c, i) => <th key={i} className="px-4 py-2 text-left font-semibold text-foreground">{c}</th>)}</tr></thead>
                <tbody>{body.map((r, ri) => <tr key={ri} className="border-b border-border last:border-0">{cells(r).map((c, i) => <td key={i} className="px-4 py-2">{inline(c, `${k}-${ri}-${i}`)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          );
        }
        return <p key={k} className="mt-4">{lines.map((l, i) => <Fragment key={i}>{i > 0 && " "}{inline(l, `${k}-${i}`)}</Fragment>)}</p>;
      })}
    </>
  );
}

const BlogPost = () => {
  const { slug = "" } = useParams();
  const { data: post, isLoading } = useQuery({
    queryKey: ["cms.blog.post", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("slug, title, excerpt, body_mdx, published_at, updated_at, reading_time_min, seo_title, seo_description, category:blog_categories(name)")
        .eq("slug", slug).eq("status", "published").maybeSingle();
      if (error) throw error;
      return data as unknown as PostRow | null;
    },
    staleTime: 5 * 60_000,
  });

  const url = `${SITE_ORIGIN}/blog/${slug}`;
  const jsonLd = post ? {
    "@context": "https://schema.org", "@type": "Article",
    headline: post.title, description: post.seo_description ?? post.excerpt ?? undefined,
    datePublished: post.published_at ?? undefined, dateModified: post.updated_at,
    author: { "@type": "Organization", name: "DocTools" },
    publisher: { "@type": "Organization", name: "DocTools" }, mainEntityOfPage: url,
  } : undefined;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={post?.seo_title ?? post?.title ?? "Blog | DocTools"} description={post?.seo_description ?? post?.excerpt ?? "Guides for DocTools."} canonical={url} jsonLd={jsonLd} noindex={!isLoading && !post} />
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
                <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  {post.published_at && <time dateTime={post.published_at}>{new Date(post.published_at).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</time>}
                  {post.reading_time_min && <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" />{post.reading_time_min} min read</span>}
                </p>
              </header>
              <div className="mt-6 text-base leading-7 text-muted-foreground">
                <Markdown source={post.body_mdx ?? ""} />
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
