import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { getPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";
import { validateMetadataOverride } from "@/seo/metadataValidation";

// The fallback page's title and description mean "this page set none of its
// own". A page the build wrote with its own text starts with the right values
// already, so on such a page nothing counts as the fallback.
const STARTED_WITH_OWN_TEXT =
  typeof document !== "undefined" &&
  document.head.querySelector('meta[name="description"][data-prerender]') !== null;
const NO_FALLBACK = "\u0000";
const INITIAL_TITLE = typeof document === "undefined" ? "" : STARTED_WITH_OWN_TEXT ? NO_FALLBACK : document.title;
const INITIAL_DESCRIPTION = STARTED_WITH_OWN_TEXT ? NO_FALLBACK : readInitialMeta('meta[name="description"]');
const INITIAL_OG_IMAGE = readInitialMeta('meta[property="og:image"]');

function readInitialMeta(selector: string): string {
  if (typeof document === "undefined") return "";
  return document.head.querySelector<HTMLMetaElement>(selector)?.content ?? "";
}

/**
 * Normalizes static, route-specific, and optional CMS metadata for each route.
 * CMS rows are read by exact path; missing rows leave the route's own metadata
 * intact. A head observer also covers pages that use Helmet directly.
 */
export default function SeoOverrides() {
  const { pathname } = useLocation();
  // The build writes structured data into each page for readers that do not
  // run scripts. The live page writes its own, so the build-time copy goes
  // once the app starts; otherwise every block would appear twice and would
  // follow the visitor to the next page.
  useEffect(() => {
    document.head.querySelectorAll("script[data-prerender]").forEach((el) => el.remove());
  }, []);
  useEffect(() => {
    let cancelled = false;
    let frame: number | null = null;
    let previousTitle: string | null = null;
    let appliedTitle: string | null = null;
    const host = typeof window !== "undefined" ? window.location.hostname : "";

    const scheduleNormalization = () => {
      if (frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        if (!cancelled) normalizeDocumentHead(pathname);
      });
    };

    const observer = new MutationObserver(scheduleNormalization);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["content", "href", "data-seo-cms"],
    });
    scheduleNormalization();

    const cleanup = () => {
      cancelled = true;
      observer.disconnect();
      if (frame !== null) window.cancelAnimationFrame(frame);
      if (appliedTitle && document.title === appliedTitle && previousTitle !== null) {
        setUniqueTitle(previousTitle);
      }
      removeCmsOverrides();
    };

    if (isPreviewOrLocalHost(host)) return cleanup;

    (async () => {
      try {
        const { data, error } = await supabase
          .from("seo_metadata")
          .select("path, title, description, canonical_url, robots, og_image, is_active")
          .eq("path", pathname)
          .eq("is_active", true)
          .maybeSingle();
        if (cancelled || error || !data || validateMetadataOverride(data).length) return;
        if (data.title) {
          previousTitle = document.title;
          appliedTitle = data.title;
          setUniqueTitle(data.title, true);
        }
        if (data.description) setCmsMeta("name", "description", data.description);
        if (data.robots) setCmsMeta("name", "robots", data.robots);
        if (data.canonical_url) setCmsLink("canonical", data.canonical_url);
        if (data.og_image) setCmsMeta("property", "og:image", data.og_image);
        scheduleNormalization();
      } catch {
        // CMS SEO overrides are optional. Keep code-defined metadata on any
        // network failure instead of producing an unhandled startup error.
      }
    })();
    return cleanup;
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

function normalizeDocumentHead(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const fallback = getPageSEO(path);
  const cmsTitle = document.head.querySelector<HTMLTitleElement>('title[data-seo-cms="true"]');
  const titles = Array.from(document.head.querySelectorAll<HTMLTitleElement>("title"));
  const activeTitle = cmsTitle ?? titles[titles.length - 1];
  const rawTitle = activeTitle?.textContent?.trim() ?? "";
  const title = rawTitle && rawTitle !== INITIAL_TITLE ? rawTitle : fallback.title;
  setUniqueTitle(title, Boolean(cmsTitle));

  const cmsDescription = document.head.querySelector<HTMLMetaElement>('meta[name="description"][data-seo-cms="true"]');
  const descriptions = Array.from(document.head.querySelectorAll<HTMLMetaElement>('meta[name="description"]'));
  const rawDescription = cmsDescription?.content ?? descriptions[descriptions.length - 1]?.content ?? "";
  const description = cmsDescription || (rawDescription && rawDescription !== INITIAL_DESCRIPTION)
    ? rawDescription
    : fallback.description;
  setUniqueMeta("name", "description", description, Boolean(cmsDescription));

  const cmsCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"][data-seo-cms="true"]');
  const cmsCanonicalValue = cmsCanonical?.getAttribute("href");
  const routeCanonical = `${SITE_ORIGIN}${path}`;
  const canonical = cmsCanonicalValue
    ? resolveCanonical(cmsCanonicalValue)
    : routeCanonical;
  setUniqueLink("canonical", canonical, undefined, Boolean(cmsCanonical));
  setUniqueLink("alternate", canonical, "x-default");
  setUniqueLink("alternate", canonical, "en");

  setUniqueMeta("property", "og:site_name", "DocTools");
  setUniqueMeta("property", "og:title", title);
  setUniqueMeta("property", "og:description", description);
  setUniqueMeta("property", "og:type", /^\/blog\/[^/]+$/.test(path) ? "article" : "website");
  setUniqueMeta("property", "og:url", canonical);
  setUniqueMeta("name", "twitter:card", "summary_large_image");
  setUniqueMeta("name", "twitter:title", title);
  setUniqueMeta("name", "twitter:description", description);

  const cmsRobots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"][data-seo-cms="true"]');
  const robots = cmsRobots?.content ?? latestMeta("name", "robots")?.content;
  if (robots) setUniqueMeta("name", "robots", robots, Boolean(cmsRobots));

  const cmsOgImage = document.head.querySelector<HTMLMetaElement>('meta[property="og:image"][data-seo-cms="true"]');
  const ogImage = cmsOgImage?.content ?? latestMeta("property", "og:image")?.content ?? INITIAL_OG_IMAGE;
  if (ogImage) setUniqueMeta("property", "og:image", ogImage, Boolean(cmsOgImage));
  const twitterImage = latestMeta("name", "twitter:image")?.content ?? ogImage;
  if (twitterImage) setUniqueMeta("name", "twitter:image", twitterImage);
}

function latestMeta(attr: "name" | "property", key: string): HTMLMetaElement | null {
  const matches = Array.from(document.head.querySelectorAll<HTMLMetaElement>(`meta[${attr}="${key}"]`));
  return matches[matches.length - 1] ?? null;
}

function setUniqueMeta(attr: "name" | "property", key: string, content: string, preferCms = false) {
  const matches = Array.from(document.head.querySelectorAll<HTMLMetaElement>(`meta[${attr}="${key}"]`));
  const el = (preferCms ? matches.find((match) => match.dataset.seoCms === "true") : undefined)
    ?? matches[matches.length - 1]
    ?? document.createElement("meta");
  if (!el) {
    return;
  }
  el.setAttribute(attr, key);
  if (el.content !== content) el.content = content;
  if (!el.isConnected) document.head.appendChild(el);
  matches.filter((match) => match !== el).forEach((match) => match.remove());
  return el;
}
function setUniqueLink(rel: string, href: string, hreflang?: string, preferCms = false) {
  const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]`;
  const matches = Array.from(document.head.querySelectorAll<HTMLLinkElement>(selector));
  const el = (preferCms ? matches.find((match) => match.dataset.seoCms === "true") : undefined)
    ?? matches[matches.length - 1]
    ?? document.createElement("link");
  if (!el) {
    return;
  }
  el.setAttribute("rel", rel);
  if (hreflang) el.setAttribute("hreflang", hreflang);
  if (el.href !== href) el.href = href;
  if (!el.isConnected) document.head.appendChild(el);
  matches.filter((match) => match !== el).forEach((match) => match.remove());
  return el;
}

function setUniqueTitle(title: string, isCms = false) {
  const matches = Array.from(document.head.querySelectorAll<HTMLTitleElement>("title"));
  const el = (isCms ? matches.find((match) => match.dataset.seoCms === "true") : undefined)
    ?? matches[matches.length - 1]
    ?? document.createElement("title");
  if (el.textContent !== title) el.textContent = title;
  if (isCms) el.dataset.seoCms = "true";
  else el.removeAttribute("data-seo-cms");
  if (!el.isConnected) document.head.appendChild(el);
  matches.filter((match) => match !== el).forEach((match) => match.remove());
  return el;
}

function setCmsMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[data-seo-cms="true"][${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    el.dataset.seoCms = "true";
    document.head.appendChild(el);
  }
  if (el.content !== content) el.content = content;
}

function setCmsLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[data-seo-cms="true"][rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    el.dataset.seoCms = "true";
    document.head.appendChild(el);
  }
  if (el.href !== href) el.href = href;
}

function removeCmsOverrides() {
  document.head.querySelectorAll('[data-seo-cms="true"]').forEach((element) => {
    if (element.tagName === "TITLE") element.removeAttribute("data-seo-cms");
    else element.remove();
  });
}

function resolveCanonical(value: string): string {
  try {
    return new URL(value, SITE_ORIGIN).href;
  } catch {
    return SITE_ORIGIN;
  }
}
