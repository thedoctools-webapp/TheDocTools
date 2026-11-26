/**
 * Compatibility route for older nested tool links.
 *
 * Current tool pages, internal links, structured data, and sitemaps use the
 * existing flat routes. This route keeps nested links working without listing
 * a client-side redirect as canonical.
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
