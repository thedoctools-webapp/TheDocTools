// Programmatic SEO landing page: /convert/:pair
// Renders a keyword-optimized hub for a format-to-format conversion, then
// funnels users into the canonical tool. Unknown pairs 404.

import { Navigate, Link, useParams } from "react-router-dom";
import { ArrowRight, ShieldCheck, Zap, Cloud, CheckCircle2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { SITE_ORIGIN } from "@/lib/seoConfig";
import { converterPairs, getConverterPair } from "@/lib/converterPairs";

export default function ConvertPair() {
  const { pair } = useParams<{ pair: string }>();
  const entry = getConverterPair(pair);
  if (!entry) return <Navigate to="/404" replace />;

  const url = `${SITE_ORIGIN}/convert/${entry.slug}`;
  const title = `${entry.from} to ${entry.to} Converter | Free, Private, In-Browser | DocTools`;
  const description = `Convert ${entry.from} to ${entry.to} online, free, and without uploads. Files never leave your device.`;

  const related = converterPairs
    .filter((p) => p.slug !== entry.slug && (p.from === entry.from || p.to === entry.to))
    .slice(0, 6);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: title,
        url,
        description,
        breadcrumb: {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_ORIGIN },
            { "@type": "ListItem", position: 2, name: "Convert", item: `${SITE_ORIGIN}/convert/${entry.slug}` },
            { "@type": "ListItem", position: 3, name: `${entry.from} to ${entry.to}`, item: url },
          ],
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: entry.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  const aliasBlurb = entry.aliases?.length
    ? ` Also known as ${entry.aliases.join(", ")}.`
    : "";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={title} description={description} canonical={url} jsonLd={jsonLd} />
      <Header />
      <main className="flex-1">
        <section className="border-b bg-gradient-to-b from-muted/40 to-background">
          <div className="container max-w-4xl py-16 md:py-24">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">
              {entry.from} to {entry.to}
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground md:text-5xl">
              Convert {entry.from} to {entry.to}, free and private
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              {entry.via
                ? `There is no single ${entry.from} to ${entry.to} tool yet. Use the ${entry.via.title} first, then add the result to the ${entry.toolTitle}. ${entry.via.note ?? ""}`
                : `Add your ${entry.from} file to the ${entry.toolTitle} and download the ${entry.to} file.`}{" "}
              Every step runs inside your browser, so nothing is uploaded.{aliasBlurb}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {entry.via && (
                <Button asChild size="lg">
                  <Link to={entry.via.href}>
                    Step 1: {entry.via.title}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              )}
              <Button asChild size="lg" variant={entry.via ? "outline" : "default"}>
                <Link to={entry.toolHref}>
                  {entry.via ? "Step 2: " : "Open the "}{entry.toolTitle}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/tools">Browse all tools</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="container max-w-4xl py-12 md:py-16">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "Private by design", body: "Your files stay on your device. No uploads, no accounts." },
              { icon: Zap, title: "Runs in your browser", body: `The ${entry.from} to ${entry.to} conversion is done on your device, with nothing to install.` },
              { icon: Cloud, title: "No upload wait", body: "The work happens on your device, so a slow connection does not hold it up." },
            ].map((f) => (
              <Card key={f.title} className="border-border/60">
                <CardContent className="p-5">
                  <f.icon className="h-5 w-5 text-primary" />
                  <h2 className="mt-3 font-semibold">{f.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="border-t bg-muted/20">
          <div className="container max-w-4xl py-12 md:py-16">
            <h2 className="font-display text-2xl font-semibold">When people use {entry.from} to {entry.to}</h2>
            <ul className="mt-6 space-y-3">
              {entry.useCases.map((u) => (
                <li key={u} className="flex gap-3 text-sm text-foreground/90">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{u}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="container max-w-4xl py-12 md:py-16">
          <h2 className="font-display text-2xl font-semibold">Frequently asked questions</h2>
          <Accordion type="single" collapsible className="mt-6">
            {entry.faqs.map((f, i) => (
              <AccordionItem key={i} value={`faq-${i}`}>
                <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
                <AccordionContent>{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {related.length > 0 && (
          <section className="border-t bg-muted/20">
            <div className="container max-w-4xl py-12 md:py-16">
              <h2 className="font-display text-2xl font-semibold">Related converters</h2>
              <div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {related.map((r) => (
                  <Link
                    key={r.slug}
                    to={`/convert/${r.slug}`}
                    className="group rounded-xl border bg-card p-4 transition hover:border-primary/50 hover:shadow-sm"
                  >
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      {r.from} to {r.to}
                    </p>
                    <p className="mt-1 font-medium group-hover:text-primary">{r.toolTitle}</p>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="container max-w-4xl py-16 text-center">
          <h2 className="font-display text-3xl font-semibold">Ready to convert your {entry.from} files?</h2>
          <p className="mt-3 text-muted-foreground">Open the tool and drop your files. No signup required.</p>
          <Button asChild size="lg" className="mt-6">
            <Link to={entry.toolHref}>
              Launch {entry.toolTitle}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </section>
      </main>
      <Footer />
    </div>
  );
}
