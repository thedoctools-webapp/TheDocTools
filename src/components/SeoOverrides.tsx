import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

/**
 * Applies CMS-driven SEO overrides for the current route.
 * Reads from public.seo_metadata by exact path match and updates document
 * <title>, meta description, canonical, and robots when present.
 * Falls back silently to code-defined SEO when no row exists.
 */
export default function SeoOverrides() {
  const { pathname } = useLocation();
  useEffect(() => {
    let cancelled = false;
    const host = typeof window !== "undefined" ? window.location.hostname : "";
    if (isPreviewOrLocalHost(host)) return () => { cancelled = true; };

    (async () => {
      try {
        const { data } = await supabase
          .from("seo_metadata")
          .select("title, description, canonical_url, robots, og_image")
          .eq("path", pathname)
          .eq("is_active", true)
          .maybeSingle();
        if (cancelled || !data) return;
        if (data.title) document.title = data.title;
        if (data.description) setMeta("name", "description", data.description);
        if (data.robots) setMeta("name", "robots", data.robots);
        if (data.canonical_url) setLink("canonical", data.canonical_url);
        if (data.og_image) setMeta("property", "og:image", data.og_image);
      } catch {
        // CMS SEO overrides are optional. Keep code-defined metadata on any
        // network failure instead of producing an unhandled startup error.
      }
    })();
    return () => { cancelled = true; };
  }, [pathname]);
  return null;
}

function isPreviewOrLocalHost(host: string) {
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".lovableproject.com") ||
    host.includes("id-preview--")
  );
}

function setMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}
function setLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}
