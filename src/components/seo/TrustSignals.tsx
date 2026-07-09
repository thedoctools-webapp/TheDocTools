/**
 * Wave S13 | Renders the trust-signal block used on About, Privacy, and
 * the footer of every hub page. Also emits an Organization JSON-LD graph
 * enriched with the `schemaWorthy` trust signals so Google's Knowledge
 * Panel picks them up.
 */
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { TRUST_SIGNALS } from "@/seo/authority";
import { SITE_ORIGIN } from "@/lib/seoConfig";

const TrustSignals = () => {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "DocTools",
    url: SITE_ORIGIN,
    knowsAbout: TRUST_SIGNALS.filter((t) => t.schemaWorthy).map((t) => t.label),
    hasCredential: TRUST_SIGNALS.filter((t) => t.schemaWorthy && t.href).map((t) => ({
      "@type": "CreativeWork",
      name: t.label,
      url: t.href!.startsWith("http") ? t.href : `${SITE_ORIGIN}${t.href}`,
    })),
  };

  return (
    <section aria-labelledby="trust-signals-heading" className="border-t bg-muted/30 py-12">
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>
      <div className="container max-w-5xl">
        <h2 id="trust-signals-heading" className="font-display text-2xl font-bold tracking-tight">
          Why teams trust DocTools
        </h2>
        <dl className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {TRUST_SIGNALS.map((t) => (
            <div key={t.label} className="rounded-xl border bg-card p-4">
              <dt className="text-sm font-semibold text-foreground">{t.label}</dt>
              <dd className="mt-1 text-sm text-muted-foreground">{t.value}</dd>
              {t.href ? (
                <Link
                  to={t.href}
                  className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
                >
                  Learn more
                </Link>
              ) : null}
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
};

export default TrustSignals;
