import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { categories, ToolDef } from "@/lib/toolCategories";
import { getPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";

const AllTools = () => {
  const [query, setQuery] = useState("");
  const seo = getPageSEO("/tools");

  // Dedupe tools that appear in multiple categories so we count once for JSON-LD.
  const allTools = useMemo(() => {
    const seen = new Map<string, ToolDef>();
    for (const cat of categories) {
      for (const t of cat.tools) if (!seen.has(t.href)) seen.set(t.href, t);
    }
    return Array.from(seen.values());
  }, []);

  const q = query.trim().toLowerCase();
  const filteredCategories = useMemo(() => {
    if (!q) return categories;
    return categories
      .map((cat) => ({
        ...cat,
        tools: cat.tools.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q) ||
            t.tags.some((tag) => tag.toLowerCase().includes(q))
        ),
      }))
      .filter((cat) => cat.tools.length > 0);
  }, [q]);

  const totalCount = allTools.length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: seo.title,
        description: seo.description,
        url: `${SITE_ORIGIN}/tools`,
        publisher: { "@type": "Organization", name: "DocTools", url: SITE_ORIGIN },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "All Tools", item: `${SITE_ORIGIN}/tools` },
        ],
      },
      {
        "@type": "ItemList",
        name: "All DocTools utilities",
        numberOfItems: totalCount,
        itemListElement: allTools.slice(0, 100).map((t, i) => ({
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
      <SEOHead
        title={seo.title}
        description={seo.description}
        canonical={`${SITE_ORIGIN}/tools`}
        jsonLd={jsonLd}
      />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-6xl py-12">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">/</span>
            <span className="text-foreground">All tools</span>
          </nav>

          <header className="mb-10 max-w-2xl">
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              All tools
            </h1>
            <p className="mt-3 text-lg text-muted-foreground">
              Browse every one of the {totalCount}+ browser-based utilities. Files are processed on your device, never uploaded.
            </p>

            <div className="relative mt-6">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 380+ tools by name, description or tag"
                className="pl-9 h-11"
                aria-label="Filter tools"
              />
            </div>
          </header>

          {filteredCategories.length === 0 ? (
            <p className="text-muted-foreground">No tools match &ldquo;{query}&rdquo;.</p>
          ) : (
            <div className="space-y-12">
              {filteredCategories.map((cat) => (
                <section key={cat.label} aria-labelledby={`cat-${cat.label}`}>
                  <div className="mb-4 flex items-baseline justify-between">
                    <h2
                      id={`cat-${cat.label}`}
                      className="font-display text-xl font-semibold text-foreground"
                    >
                      {cat.label}
                    </h2>
                    <span className="text-xs text-muted-foreground">{cat.tools.length} tools</span>
                  </div>
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {cat.tools.map((t) => {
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
                                  <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                                    Popular
                                  </Badge>
                                )}
                                {t.isNew && (
                                  <Badge className="h-4 px-1.5 text-[10px]">New</Badge>
                                )}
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
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default AllTools;
