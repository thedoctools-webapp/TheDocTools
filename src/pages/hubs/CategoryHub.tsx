/**
 * Wave S2 | Category hub page (`/category/:slug`).
 *
 * Registry-driven hub with:
 *   - H1 + 40-60 word answer block (feeds AI Overviews).
 *   - Subcategory grid (spoke pages).
 *   - Tool list scoped to this category (from TOOLS registry).
 *   - Breadcrumb + CollectionPage + ItemList JSON-LD.
 */
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { categoryHead } from "@/seo/pageHead";
import { Card, CardContent } from "@/components/ui/card";
import { CATEGORIES, TOOLS } from "@/seo/registry";
import { url, SITE_ORIGIN } from "@/seo/urls";

export default function CategoryHub() {
  const { slug = "" } = useParams<{ slug: string }>();
  const category = CATEGORIES.find((c) => c.slug === slug);
  if (!category) return <Navigate to="/tools" replace />;

  const tools = TOOLS.filter((t) => t.categoryId === category.id && t.indexable);
  const canonical = url.absolute(url.category(category));
  const { title } = categoryHead(category);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: title,
        url: canonical,
        description: category.description,
        publisher: { "@type": "Organization", name: "DocTools", url: SITE_ORIGIN },
        about: category.entityIds.map((id) => ({ "@type": "Thing", name: id })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_ORIGIN + "/" },
          { "@type": "ListItem", position: 2, name: "All tools", item: SITE_ORIGIN + "/tools" },
          { "@type": "ListItem", position: 3, name: category.name, item: canonical },
        ],
      },
      {
        "@type": "ItemList",
        name: category.name,
        numberOfItems: tools.length,
        itemListElement: tools.map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: url.absolute(url.tool(category, t)),
          name: t.name,
        })),
      },
    ],
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={title} description={category.description} canonical={canonical} jsonLd={jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-5xl py-12">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">|</span>
            <Link to="/tools" className="hover:text-foreground">All tools</Link>
            <span className="mx-1.5">|</span>
            <span className="text-foreground">{category.name}</span>
          </nav>
          <header className="mb-8 max-w-3xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">Category hub</p>
            <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{category.h1}</h1>
            <p className="mt-4 text-lg text-muted-foreground">{category.answer}</p>
          </header>

          <section className="mb-12">
            <h2 className="font-display text-2xl font-semibold">Subcategories</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {category.subcategories.map((s) => (
                <Card key={s.id} className="border-border/60 transition hover:border-primary/40">
                  <CardContent className="p-5">
                    <Link to={url.subcategory(category, s)} className="group block">
                      <p className="font-semibold group-hover:text-primary">{s.name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{s.summary}</p>
                      <span className="mt-3 inline-flex items-center text-xs text-primary">
                        Explore <ArrowRight className="ml-1 h-3 w-3" />
                      </span>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {tools.length > 0 && (
            <section>
              <h2 className="font-display text-2xl font-semibold">{tools.length} tools in {category.name}</h2>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {tools.map((t) => (
                  <li key={t.id}>
                    <Link
                      to={url.tool(category, t)}
                      className="block rounded-lg border bg-card p-3 text-sm transition hover:border-primary/40 hover:bg-accent"
                    >
                      <p className="font-medium">{t.name}</p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{t.description}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
