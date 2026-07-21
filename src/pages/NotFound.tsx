import { useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Compass, Home, Search, WrenchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { recordRouteAlert } from "@/lib/monitoring";

// Branded 404 page. If the pathname looks like a tool slug (single segment,
// lowercase, hyphenated), we render a "tool not found" variant with recovery
// links to Search / All tools / Home. Everything else shows the generic 404.
const TOOL_SLUG_RE = /^\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED = new Set([
  "/login",
  "/signup",
  "/admin",
  "/dashboard",
  "/settings",
  "/checkout",
  "/pricing",
  "/blog",
  "/docs",
  "/help",
]);

const NotFound = () => {
  const location = useLocation();
  const looksLikeTool = useMemo(() => {
    const p = location.pathname;
    if (RESERVED.has(p)) return false;
    if (p.startsWith("/admin/") || p.startsWith("/dashboard/")) return false;
    return TOOL_SLUG_RE.test(p);
  }, [location.pathname]);

  const slug = location.pathname.replace(/^\//, "");
  const searchQuery = slug.replace(/-/g, " ").trim();

  useEffect(() => {
    recordRouteAlert({
      kind: "route_404",
      pathname: location.pathname,
      metadata: { looksLikeTool },
    });
  }, [location.pathname, looksLikeTool]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-16">
      <Helmet prioritizeSeoTags>
        <title>
          {looksLikeTool
            ? `Tool not found | DocTools`
            : `404 | Page not found | DocTools`}
        </title>
        <meta name="robots" content="noindex,follow" />
      </Helmet>
      <div className="w-full max-w-xl text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          {looksLikeTool ? <WrenchIcon className="h-8 w-8" /> : <Compass className="h-8 w-8" />}
        </div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {looksLikeTool ? "Tool not found" : "Page not found"}
        </p>
        <h1 className="mb-3 font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          {looksLikeTool
            ? `We couldn't find "${slug}"`
            : "This page doesn't exist"}
        </h1>
        <p className="mb-8 text-muted-foreground">
          {looksLikeTool
            ? "The tool may have been renamed, retired, or is still being built. Try searching or browse our full catalog of 380+ tools."
            : "The link may be broken or the page may have moved. Head back home or search for what you need."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link to={`/search?q=${encodeURIComponent(searchQuery)}`}>
              <Search className="mr-2 h-4 w-4" />
              Search tools
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/all-tools">
              <Compass className="mr-2 h-4 w-4" />
              Browse all tools
            </Link>
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link to="/">
              <Home className="mr-2 h-4 w-4" />
              Home
            </Link>
          </Button>
        </div>
        <button
          type="button"
          onClick={() => window.history.back()}
          className="mt-6 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-1 h-3 w-3" />
          Go back
        </button>
      </div>
    </div>
  );
};

export default NotFound;
