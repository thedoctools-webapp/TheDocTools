import { useMemo } from "react";
import { Link, useParams, Navigate } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { categories } from "@/lib/toolCategories";
import { SITE_ORIGIN } from "@/lib/seoConfig";

const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ToolCategoryPage = () => {
  const { categorySlug = "" } = useParams<{ categorySlug: string }>();

  const category = useMemo(
    () => categories.find((c) => slugify(c.label) === categorySlug),
    [categorySlug]
  );

  if (!category) return <Navigate to="/tools" replace />;

  const canonical = `${SITE_ORIGIN}/tools/${categorySlug}`;
  const title = `${category.label} tools | DocTools`;
  const description = `Browse ${category.tools.length} free, browser-based ${category.label.toLowerCase()} tools. No signup, files processed on your device.`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: title,
        description,
        url: canonical,
        publisher: { "@type": "Organization", name: "DocTools", url: SITE_ORIGIN },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "All Tools", item: `${SITE_ORIGIN}/tools` },
          { "@type": "ListItem", position: 3, name: category.label, item: canonical },
        ],
      },
      {
        "@type": "ItemList",
        name: `${category.label} tools`,
        numberOfItems: category.tools.length,
        itemListElement: category.tools.map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${SITE_ORIGIN}${t.href}`,
          name: t.title,
        })),
      },
    ],
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={title} description={description} canonical={canonical} jsonLd={jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-6xl py-12">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">/</span>
            <Link to="/tools" className="hover:text-foreground">All tools</Link>
            <span className="mx-1.5">/</span>
            <span className="text-foreground">{category.label}</span>
          </nav>

          <header className="mb-10 max-w-2xl">
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              {category.label}
            </h1>
            <p className="mt-3 text-lg text-muted-foreground">{description}</p>
          </header>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {category.tools.map((t) => {
              const Icon = t.icon;
              return (
                <li key={t.href}>
                  <Link
                    to={t.href}
                    className="group flex h-full items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                        t.colorClass
                      )}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4 text-primary-foreground" strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                          {t.title}
                        </span>
                        {t.isPopular && (
                          <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">Popular</Badge>
                        )}
                        {t.isNew && <Badge className="h-4 px-1.5 text-[10px]">New</Badge>}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                        {t.description}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default ToolCategoryPage;
