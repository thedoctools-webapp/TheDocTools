import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import EditorialMarkdown from "@/components/EditorialMarkdown";
import { supabase } from "@/integrations/supabase/client";
import { contentHead, docPath, isPublicSlug, type PublishedDoc } from "@/seo/publishedContent";

export default function DocPage() {
  const { section = "", slug = "" } = useParams();
  const valid = isPublicSlug(section) && isPublicSlug(slug);
  const query = useQuery({
    queryKey: ["docs.public.page", section, slug], enabled: valid,
    queryFn: async () => {
      const { data, error } = await supabase.from("doc_pages")
        .select("slug,title,excerpt,body_mdx,published_at,updated_at,reading_time_min,seo_title,seo_description,og_image,section:doc_sections!inner(slug,name)")
        .eq("slug", slug).eq("section.slug", section).eq("status", "published").is("deleted_at", null)
        .or(`published_at.is.null,published_at.lte.${new Date().toISOString()}`).maybeSingle();
      if (error) throw error;
      return data as unknown as PublishedDoc | null;
    }, staleTime: 5 * 60_000,
  });
  const post = query.data;
  const head = post ? contentHead(post, docPath(post), false) : null;
  return <div className="flex min-h-dvh flex-col bg-background">
    <SEOHead title={head?.title ?? "Documentation | DocTools"} description={head?.description ?? "DocTools documentation."} canonical={head?.canonical} jsonLd={head?.jsonLd} noindex={!post && !query.isLoading} />
    <Header /><main className="container max-w-3xl flex-1 py-10 md:py-16">
      <Link to="/docs" className="inline-flex min-h-11 items-center text-primary underline">All documentation</Link>
      {query.isLoading && valid ? <p role="status">Loading documentation...</p> : query.error ? <p role="alert">Documentation could not be loaded. Please try again.</p> : !post ? <h1 className="mt-6 font-display text-3xl font-bold">Documentation not found</h1> : <article>
        <p className="mt-6 text-sm text-muted-foreground">{post.section.name}</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-foreground">{post.title}</h1>
        <div className="mt-6 text-base leading-7 text-muted-foreground"><EditorialMarkdown source={post.body_mdx ?? ""} /></div>
      </article>}
    </main><Footer />
  </div>;
}