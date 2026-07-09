/**
 * Wave S2 | Legacy redirect gate.
 *
 * Mounted once at app root. Watches the URL; if it matches a rule in
 * `LEGACY_REDIRECTS`, performs a client-side replace to the canonical target.
 * Combined with the canonical <link> tags emitted on the destination pages,
 * this consolidates crawl signals as effectively as an HTTP 301 within the
 * SPA constraints of Lovable hosting.
 */
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { findRedirect } from "@/seo/redirects";

export default function RedirectGate() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const rule = findRedirect(pathname);
    if (rule) navigate(rule.to + search + hash, { replace: true });
  }, [pathname, search, hash, navigate]);
  return null;
}
