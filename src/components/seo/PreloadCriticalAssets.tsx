/**
 * Wave S9 | Performance & Core Web Vitals hints for SEO.
 *
 * Emits `<link rel="preconnect">` for third-party origins and
 * `<link rel="preload">` for the LCP hero image on a given route. Kept
 * intentionally small: only what actually improves LCP / CLS / INP moves
 * SEO rankings. Everything else is a distraction.
 *
 * Usage: drop `<PreloadCriticalAssets lcpImage="/og/home.png" />` in the
 * page that owns the LCP element.
 */
import { Helmet } from "react-helmet-async";

interface Props {
  /** Absolute path to the LCP image (usually the hero) if applicable. */
  lcpImage?: string;
  /** Extra origins to preconnect to (fonts, analytics). */
  preconnect?: string[];
  /** Extra font URLs (woff2) to preload. */
  fonts?: string[];
}

const DEFAULT_PRECONNECT = [
  "https://fonts.googleapis.com",
  "https://fonts.gstatic.com",
];

const PreloadCriticalAssets = ({ lcpImage, preconnect = [], fonts = [] }: Props) => {
  const origins = [...new Set([...DEFAULT_PRECONNECT, ...preconnect])];
  return (
    <Helmet>
      {origins.map((o) => (
        <link key={o} rel="preconnect" href={o} crossOrigin="" />
      ))}
      {lcpImage ? (
        <link rel="preload" as="image" href={lcpImage} fetchPriority="high" />
      ) : null}
      {fonts.map((href) => (
        <link
          key={href}
          rel="preload"
          as="font"
          type="font/woff2"
          href={href}
          crossOrigin=""
        />
      ))}
    </Helmet>
  );
};

export default PreloadCriticalAssets;
