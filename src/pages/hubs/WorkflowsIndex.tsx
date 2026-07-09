/**
 * Wave S2 | Workflows index (`/workflows`).
 *
 * Lists every registered multi-tool workflow. Improves topical authority by
 * grouping semantically related tools under editorialized recipes.
 */
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { WORKFLOWS } from "@/seo/registry";
import { url, SITE_ORIGIN } from "@/seo/urls";

export default function WorkflowsIndex() {
  const canonical = url.absolute(url.workflows());
  const title = "Document workflows | DocTools";
  const description =
    "Multi-step recipes that combine DocTools tools to solve real jobs: prepare a PDF for email, turn a scan into a searchable PDF, and more.";
  const workflows = WORKFLOWS.filter((w) => w.indexable);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    url: canonical,
    description,
    hasPart: workflows.map((w) => ({
      "@type": "HowTo",
      name: w.name,
      url: url.absolute(url.workflow(w)),
    })),
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={title} description={description} canonical={canonical} jsonLd={jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-4xl py-12">
          <header className="mb-8 max-w-2xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">Workflows</p>
            <h1 className="font-display text-4xl font-bold tracking-tight">Recipes that chain DocTools together</h1>
            <p className="mt-3 text-lg text-muted-foreground">{description}</p>
          </header>
          <ul className="grid gap-4 sm:grid-cols-2">
            {workflows.map((w) => (
              <li key={w.id}>
                <Link
                  to={url.workflow(w)}
                  className="block rounded-xl border bg-card p-5 transition hover:border-primary/40 hover:bg-accent"
                >
                  <p className="font-display text-lg font-semibold">{w.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{w.description}</p>
                  <p className="mt-3 text-xs uppercase tracking-wide text-primary">
                    {w.steps.length} steps
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}

// Silence unused SITE_ORIGIN import lint if tree-shaken.
void SITE_ORIGIN;
