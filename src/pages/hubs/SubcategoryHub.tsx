/**
 * Wave S2 | Subcategory hub (`/category/:slug/:subSlug`).
 *
 * Depth-2 spoke page grouping tools by intent within a category. Ensures the
 * 2-click depth budget from any tool -> its intent hub -> category hub -> home.
 */
import { Link, Navigate, useParams } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { CATEGORIES, TOOLS } from "@/seo/registry";
import { url, SITE_ORIGIN } from "@/seo/urls";

export default function SubcategoryHub() {
  const { slug = "", subSlug = "" } = useParams<{ slug: string; subSlug: string }>();
  const category = CATEGORIES.find((c) => c.slug === slug);
  const subcategory = category?.subcategories.find((s) => s.slug === subSlug);
  if (!category || !subcategory) return <Navigate to="/tools" replace />;

  const tools = TOOLS.filter(
    (t) => t.categoryId === category.id && t.subcategoryId === subcategory.id && t.indexable,
  );
  const canonical = url.absolute(url.subcategory(category, subcategory));
  const title = `${subcategory.name} tools | ${category.name} | DocTools`;
  const description = `${subcategory.summary} The tools run in your browser with no signup; a tool that uses an outside service says so on its page.`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: title,
        description,
        url: canonical,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_ORIGIN + "/" },
          { "@type": "ListItem", position: 2, name: category.name, item: url.absolute(url.category(category)) },
          { "@type": "ListItem", position: 3, name: subcategory.name, item: canonical },
        ],
      },
      {
        "@type": "ItemList",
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
      <SEOHead title={title} description={description} canonical={canonical} jsonLd={jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-4xl py-12">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">|</span>
            <Link to={url.category(category)} className="hover:text-foreground">{category.name}</Link>
            <span className="mx-1.5">|</span>
            <span className="text-foreground">{subcategory.name}</span>
          </nav>
          <header className="mb-8 max-w-2xl">
            <h1 className="font-display text-4xl font-bold tracking-tight">{subcategory.name}</h1>
            <p className="mt-3 text-lg text-muted-foreground">{subcategory.summary}</p>
          </header>
          {tools.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {tools.map((t) => (
                <li key={t.id}>
                  <Link
                    to={url.tool(category, t)}
                    className="block rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:bg-accent"
                  >
                    <p className="font-semibold">{t.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{t.description}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">More tools land in this section soon.</p>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
