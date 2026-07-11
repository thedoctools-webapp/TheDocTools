// Wave 6 - Global route announcer. SPA navigation does not trigger the browser's
// native "page loaded" announcement, leaving screen reader users unaware that
// content changed. This component watches location + document.title and pushes
// the new title into a polite aria-live region on every route change.
import * as React from "react";
import { useLocation } from "react-router-dom";
import { LiveRegion } from "./LiveRegion";

export default function RouteAnnouncer() {
  const location = useLocation();
  const [message, setMessage] = React.useState("");
  const firstRender = React.useRef(true);

  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // Wait for Helmet to update <title> after the route mounts.
    const t = window.setTimeout(() => {
      const title = document.title || location.pathname;
      setMessage(`Navigated to ${title}`);
    }, 150);
    return () => window.clearTimeout(t);
  }, [location.pathname, location.search]);

  return <LiveRegion politeness="polite">{message}</LiveRegion>;
}
