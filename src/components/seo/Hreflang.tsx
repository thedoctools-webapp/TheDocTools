/**
 * Wave S11 | Emits <link rel="alternate" hreflang="..."> tags for a
 * canonical pathname. Drop into any hub or tool page that has (or will
 * have) a translated sibling. Locale detection lives in `src/seo/i18n.ts`
 * so the list stays consistent with the router.
 */
import { Helmet } from "react-helmet-async";
import { buildHreflangs, type Locale } from "@/seo/i18n";

interface Props {
  path: string;
  available?: Locale[];
}

const Hreflang = ({ path, available }: Props) => {
  const links = buildHreflangs(path, available);
  return (
    <Helmet>
      {links.map((l) => (
        <link key={l.hreflang} rel="alternate" hrefLang={l.hreflang} href={l.href} />
      ))}
    </Helmet>
  );
};

export default Hreflang;
