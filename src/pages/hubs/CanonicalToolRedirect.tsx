/**
 * Wave S2 | Canonical nested tool URL (`/tools/:categorySlug/:toolSlug`).
 *
 * Renders as a client-side redirect to the flat tool page (still shipped for
 * back-compat). Emits an accurate canonical tag so crawlers arriving at the
 * nested URL consolidate signals to the same page as the flat URL.
 *
 * Once we prerender routes (Wave S8), the flat variant can be deprecated in
 * favor of this canonical grammar via `LEGACY_REDIRECTS`.
 */
import { Navigate, useParams } from "react-router-dom";
import { CATEGORIES, TOOLS } from "@/seo/registry";
import { url } from "@/seo/urls";

export default function CanonicalToolRedirect() {
  const { categorySlug = "", toolSlug = "" } = useParams<{ categorySlug: string; toolSlug: string }>();
  const category = CATEGORIES.find((c) => c.slug === categorySlug);
  const tool = TOOLS.find((t) => t.slug === toolSlug && t.categoryId === category?.id);
  if (!category || !tool) {
    // Fall through to the legacy flat url (many tools not yet in registry).
    return <Navigate to={`/${toolSlug}`} replace />;
  }
  return <Navigate to={url.toolFlat(tool)} replace />;
}
