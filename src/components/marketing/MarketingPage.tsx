import { ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

interface MarketingPageProps {
  title: string;
  description: string;
  eyebrow?: string;
  heading: string;
  subheading?: string;
  children: ReactNode;
  canonical?: string;
}

export default function MarketingPage({
  title,
  description,
  eyebrow,
  heading,
  subheading,
  children,
  canonical,
}: MarketingPageProps) {
  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        {canonical && <link rel="canonical" href={canonical} />}
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
      </Helmet>
      <Header />
      <main>
        <section className="border-b bg-gradient-to-b from-muted/40 to-background">
          <div className="container max-w-5xl py-16 md:py-24">
            {eyebrow && (
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">
                {eyebrow}
              </p>
            )}
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground md:text-5xl">
              {heading}
            </h1>
            {subheading && (
              <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{subheading}</p>
            )}
          </div>
        </section>
        <section className="container max-w-5xl py-12 md:py-16">{children}</section>
      </main>
      <Footer />
    </div>
  );
}
