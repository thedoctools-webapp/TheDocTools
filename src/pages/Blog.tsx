import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { useBlogCategories, useBlogPosts } from "@/hooks/useBlog";
import { Skeleton } from "@/components/ui/skeleton";
import { getPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=800&h=500&fit=crop";

const Blog = () => {
  const [activeCategory, setActiveCategory] = useState("all");
  const { data: categories, loading: catLoading } = useBlogCategories();
  const { data: posts, loading: postsLoading } = useBlogPosts(activeCategory);

  const tabs = useMemo(
    () => [{ slug: "all", name: "All" }, ...categories.map((c) => ({ slug: c.slug, name: c.name }))],
    [categories]
  );

  const seo = getPageSEO("/blog");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: seo.title,
    description: seo.description,
    url: `${SITE_ORIGIN}/blog`,
    publisher: { "@type": "Organization", name: "DocTools", url: SITE_ORIGIN },
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={seo.title} description={seo.description} canonical={`${SITE_ORIGIN}/blog`} jsonLd={jsonLd} />
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-12"
          >
            <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl">Blog</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Tips, tutorials, and updates from the DocTools team
            </p>
          </motion.div>

          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {catLoading && tabs.length === 1
              ? Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-24" />
                ))
              : tabs.map((tab) => (
                  <Button
                    key={tab.slug}
                    variant={activeCategory === tab.slug ? "default" : "outline"}
                    size="sm"
                    onClick={() => setActiveCategory(tab.slug)}
                  >
                    {tab.name}
                  </Button>
                ))}
          </div>

          {postsLoading ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-80 w-full" />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="mx-auto max-w-md rounded-2xl border bg-card p-6 text-center">
              <p className="font-display text-base font-semibold text-foreground">Articles are on the way</p>
              <p className="mt-2 text-sm text-muted-foreground">While we write them, jump straight into the most popular tools.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {[["/compress-pdf", "Compress PDF"], ["/merge-pdf", "Merge PDF"], ["/image-compressor", "Image Compressor"]].map(([href, label]) => (
                  <Button key={href} asChild variant="outline" size="sm" className="h-10"><Link to={href}>{label}</Link></Button>
                ))}
              </div>
              <Button asChild className="mt-4 h-11 w-full"><Link to="/tools">Browse all tools</Link></Button>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, index) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.05, 0.4) }}
                >
                  <Link to={`/blog/${post.slug}`}>
                    <Card className="h-full overflow-hidden hover:shadow-lg transition-all group">
                      <div className="aspect-video overflow-hidden">
                        <img
                          src={post.cover_image || FALLBACK_IMG}
                          alt={post.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <CardHeader>
                        <div className="flex items-center gap-2 mb-2">
                          {post.category?.name && (
                            <Badge variant="secondary">{post.category.name}</Badge>
                          )}
                          {post.published_at && (
                            <span className="text-xs text-muted-foreground">
                              {new Date(post.published_at).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </span>
                          )}
                        </div>
                        <CardTitle className="line-clamp-2 group-hover:text-primary transition-colors">
                          {post.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {post.excerpt && (
                          <CardDescription className="line-clamp-2">
                            {post.excerpt}
                          </CardDescription>
                        )}
                        {post.reading_time_min != null && (
                          <p className="text-xs text-muted-foreground mt-3">
                            {post.reading_time_min} min read
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Blog;
