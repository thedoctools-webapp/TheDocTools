/**
 * Wave S8 | Glossary hub + per-entity page.
 *
 * The glossary is a programmatic hub: one page per entity, generated from
 * the registry. It serves both users (canonical definitions) and search /
 * AI crawlers (dense entity coverage with Wikipedia + Wikidata sameAs).
 *
 * Route wiring is left to the router owner; this file exports the components.
 */
import { useParams, Link } from "react-router-dom";
import SEOHead from "@/components/SEOHead";
import { SITE_ORIGIN } from "@/lib/seoConfig";
import { glossaryEntries } from "@/seo/programmatic";
import { CATEGORIES, TOOL_MAP } from "@/seo/registry";
import { url } from "@/seo/urls";

const entries = glossaryEntries();

export const GlossaryIndex = () => {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: "DocTools glossary",
    hasDefinedTerm: entries.map((e) => ({
      "@type": "DefinedTerm",
      name: e.name,
      description: e.definition,
      url: `${SITE_ORIGIN}${e.href}`,
      ...(e.sameAs.length ? { sameAs: e.sameAs } : {}),
    })),
  };
  return (
    <main className="container mx-auto px-4 py-10">
      <SEOHead
        title="DocTools glossary | file formats, standards, and techniques"
        description="Plain-English definitions for the file formats, standards, and techniques the DocTools suite works with."
        jsonLd={jsonLd}
      />
      <h1 className="text-3xl font-bold mb-6">Glossary</h1>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((e) => (
          <li key={e.id} className="rounded-md border border-border/60 p-4">
            <Link to={e.href} className="font-semibold hover:underline">
              {e.name}
            </Link>
            <p className="text-sm text-muted-foreground mt-1">{e.definition}</p>
          </li>
        ))}
      </ul>
    </main>
  );
};

export const GlossaryEntryPage = () => {
  const { id } = useParams<{ id: string }>();
  const entry = entries.find((e) => e.id === id);
  if (!entry) {
    return (
      <main className="container mx-auto px-4 py-10">
        <SEOHead
          title="Glossary term not found | DocTools"
          description="This glossary entry does not exist."
          noindex
        />
        <p>Term not found. <Link to="/glossary" className="underline">Back to glossary</Link>.</p>
      </main>
    );
  }
  const relatedTools = entry.toolIds.map((tid) => TOOL_MAP[tid]).filter(Boolean);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: entry.name,
    description: entry.definition,
    inDefinedTermSet: `${SITE_ORIGIN}/glossary`,
    url: `${SITE_ORIGIN}${entry.href}`,
    ...(entry.sameAs.length ? { sameAs: entry.sameAs } : {}),
  };
  return (
    <main className="container mx-auto px-4 py-10">
      <SEOHead
        title={`${entry.name} | DocTools glossary`}
        description={entry.definition}
        jsonLd={jsonLd}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground mb-4">
        <Link to="/glossary" className="hover:underline">Glossary</Link>
        <span aria-hidden> / </span>
        <span>{entry.name}</span>
      </nav>
      <h1 className="text-3xl font-bold mb-3">{entry.name}</h1>
      <p className="text-lg mb-6">{entry.definition}</p>
      {entry.sameAs.length ? (
        <p className="text-sm text-muted-foreground mb-6">
          References:{" "}
          {entry.sameAs.map((s, i) => (
            <span key={s}>
              {i > 0 ? " | " : null}
              <a href={s} rel="nofollow noreferrer" target="_blank" className="underline">
                {new URL(s).hostname.replace(/^www\./, "")}
              </a>
            </span>
          ))}
        </p>
      ) : null}
      {relatedTools.length ? (
        <section>
          <h2 className="text-xl font-semibold mb-3">Tools that use {entry.name}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {relatedTools.map((t) => {
              const cat = CATEGORIES.find((c) => c.id === t.categoryId)!;
              return (
                <li key={t.id}>
                  <Link to={url.tool(cat, t)} className="hover:underline">
                    {t.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </main>
  );
};

export default GlossaryIndex;
