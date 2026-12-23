/**
 * Wave S2 | Individual workflow (`/workflows/:slug`).
 *
 * Emits HowTo JSON-LD covering the whole flow plus ItemList referencing the
 * tools in order. AI answer engines can cite the recipe with links to each
 * step; users get a numbered visual guide.
 */
import { Link, Navigate, useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { workflowHead } from "@/seo/pageHead";
import { CATEGORIES, TOOL_MAP, WORKFLOWS } from "@/seo/registry";
import { url, SITE_ORIGIN } from "@/seo/urls";

export default function WorkflowHub() {
  const { slug = "" } = useParams<{ slug: string }>();
  const workflow = WORKFLOWS.find((w) => w.slug === slug);
  if (!workflow) return <Navigate to="/workflows" replace />;

  const canonical = url.absolute(url.workflow(workflow));
  const { title } = workflowHead(workflow);

  const stepDetails = workflow.steps.map((step) => {
    const tool = TOOL_MAP[step.toolId];
    const category = tool ? CATEGORIES.find((c) => c.id === tool.categoryId) : undefined;
    return {
      ...step,
      tool,
      href: tool && category ? url.tool(category, tool) : `/${step.toolId}`,
      name: tool?.name ?? step.toolId,
    };
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "HowTo",
        name: workflow.name,
        description: workflow.description,
        url: canonical,
        step: stepDetails.map((s, i) => ({
          "@type": "HowToStep",
          position: i + 1,
          name: s.name,
          text: s.purpose,
          url: url.absolute(s.href),
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_ORIGIN + "/" },
          { "@type": "ListItem", position: 2, name: "Workflows", item: url.absolute(url.workflows()) },
          { "@type": "ListItem", position: 3, name: workflow.name, item: canonical },
        ],
      },
    ],
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={title} description={workflow.description} canonical={canonical} jsonLd={jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-3xl py-12">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">|</span>
            <Link to={url.workflows()} className="hover:text-foreground">Workflows</Link>
            <span className="mx-1.5">|</span>
            <span className="text-foreground">{workflow.name}</span>
          </nav>
          <header className="mb-8">
            <h1 className="font-display text-4xl font-bold tracking-tight">{workflow.h1}</h1>
            <p className="mt-3 text-lg text-muted-foreground">{workflow.answer}</p>
          </header>

          <ol className="space-y-4">
            {stepDetails.map((s, i) => (
              <li key={i} className="rounded-xl border bg-card p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link to={s.href} className="font-display text-lg font-semibold hover:text-primary">
                      {s.name}
                    </Link>
                    <p className="mt-1 text-sm text-muted-foreground">{s.purpose}</p>
                    {s.tool && (
                      <p className="mt-2 inline-flex items-center gap-1 text-xs text-primary">
                        <CheckCircle2 className="h-3 w-3" /> Runs entirely in your browser
                      </p>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <Footer />
    </div>
  );
}
