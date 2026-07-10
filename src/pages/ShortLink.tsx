// D+180 | Short-URL redirector | /s/:code decodes base64url payload → destination + UTM.
import { useEffect } from "react";
import { useParams, Navigate } from "react-router-dom";
import { trackEvent } from "@/lib/analytics";

function fromBase64Url(s: string): string | null {
  try {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=");
    return decodeURIComponent(escape(atob(b64)));
  } catch {
    return null;
  }
}

export function encodeShortLink(path: string, params: Record<string, string> = {}) {
  const url = new URL(path, window.location.origin);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const rel = url.pathname + url.search;
  const b64 = btoa(unescape(encodeURIComponent(rel)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${window.location.origin}/s/${b64}`;
}

export default function ShortLink() {
  const { code } = useParams<{ code: string }>();
  const decoded = code ? fromBase64Url(code) : null;

  useEffect(() => {
    if (decoded) trackEvent("short_link_visit", { code, to: decoded });
  }, [code, decoded]);

  if (!decoded || !decoded.startsWith("/")) return <Navigate to="/" replace />;
  return <Navigate to={decoded} replace />;
}
