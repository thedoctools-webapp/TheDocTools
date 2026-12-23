import { createRoot } from "react-dom/client";
import { ThemeProvider } from "next-themes";
import { PreferencesProvider } from "@/contexts/PreferencesContext";
import { HelmetProvider } from "react-helmet-async";
import { MotionConfig } from "framer-motion";
import App from "./App.tsx";
// Self-hosted fonts with font-display: optional (Wave 6) to stabilize CLS.
// See ADR-0001. Fontsource's default `swap` is overridden by our @font-face
// declarations in styles/fonts.css.
import "./styles/fonts.css";
import "./index.css";
import { installErrorReporter } from "./lib/errorReporter";
import { installGlobalErrorHandlers } from "./lib/logger";
import { initI18n } from "./lib/i18n";

installErrorReporter();
installGlobalErrorHandlers();
initI18n().catch(() => {});

// Non-critical services start after the first screen is drawn so slow
// phones paint content first.
const whenIdle = (cb: () => void) => {
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(cb, { timeout: 4000 });
  else window.setTimeout(cb, 1500);
};
whenIdle(() => {
  import("./lib/diagnostics").then((m) => m.installDiagnostics()).catch(() => {});
  import("./lib/webVitals").then((m) => m.installWebVitals()).catch(() => {});
  import("./lib/analytics/track").then((m) => m.installAnalytics()).catch(() => {});
  import("./lib/sentry").then((m) => m.initSentry()).catch(() => {});
  import("./lib/monitoring").then((m) => m.initMonitoring()).catch(() => {});
  import("./lib/monitoring/schemaValidator").then((m) => m.validateToolsSchema()).catch(() => {});
});

// Cache-busting: purge any stale service workers & caches from prior deploys
// (a common cause of "blank white page" after updates).
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => r.unregister().catch(() => {}));
  }).catch(() => {});
}
if ("caches" in window) {
  caches.keys().then((keys) => keys.forEach((k) => caches.delete(k).catch(() => {}))).catch(() => {});
}

// Stale-bundle recovery: after a new release, an open tab may request files
// that no longer exist. Reload once (guarded by a timestamp so it can't
// loop), otherwise show a branded "new version" card instead of a blank page.
const STALE_RE = /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i;
const showUpdateCard = () => {
  if (document.getElementById("dt-update-card")) return;
  const el = document.createElement("div");
  el.id = "dt-update-card";
  el.setAttribute("role", "alertdialog");
  el.setAttribute("aria-label", "New version available");
  el.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:1.5rem;background:#1a202c;font-family:'Work Sans',system-ui,sans-serif;color:#e2e8f0";
  el.innerHTML = `<div style="max-width:22rem;text-align:center;border:1px solid #4a5568;background:#2d3748;border-radius:1rem;padding:1.75rem">
    <h1 style="font-family:'JetBrains Mono',monospace;font-size:1.125rem;margin:0 0 .5rem">New version available</h1>
    <p style="font-size:.875rem;color:#a0aec0;margin:0 0 1.25rem">DocTools was just updated. Reload to get the latest version.</p>
    <button onclick="location.reload()" style="min-height:44px;width:100%;border:0;border-radius:.625rem;background:#a0aec0;color:#1a202c;font-weight:600;cursor:pointer">Reload</button>
  </div>`;
  document.body.appendChild(el);
};
const recoverFromStale = () => {
  const last = Number(sessionStorage.getItem("chunk-reload-at") || 0);
  if (Date.now() - last > 30_000) {
    sessionStorage.setItem("chunk-reload-at", String(Date.now()));
    location.reload();
  } else {
    showUpdateCard();
  }
};
window.addEventListener("vite:preloadError", (e) => {
  e.preventDefault();
  recoverFromStale();
});
window.addEventListener("error", (e) => {
  if (STALE_RE.test(e.message || "")) recoverFromStale();
});
window.addEventListener("unhandledrejection", (e) => {
  const r = e.reason as { message?: string } | undefined;
  if (STALE_RE.test(r?.message || String(e.reason || ""))) recoverFromStale();
});

const rootEl = document.getElementById("root")!;
try {
  createRoot(rootEl).render(
    <HelmetProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <PreferencesProvider>
          <MotionConfig reducedMotion="user">
            <App />
          </MotionConfig>
        </PreferencesProvider>
      </ThemeProvider>
    </HelmetProvider>
  );
} catch (err) {
  console.error("Fatal render failure", err);
  rootEl.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui;padding:2rem;text-align:center">
      <div>
        <h1 style="font-size:1.25rem;margin-bottom:0.5rem">Something went wrong</h1>
        <p style="color:#666;margin-bottom:1rem;font-size:0.875rem">The app failed to load. Try reloading or clearing your cache.</p>
        <button onclick="location.reload()" style="padding:0.5rem 1rem;border:1px solid #5B8CFF;background:#5B8CFF;color:#fff;border-radius:6px;cursor:pointer;margin-right:0.5rem">Reload</button>
        <button onclick="localStorage.clear();sessionStorage.clear();location.reload()" style="padding:0.5rem 1rem;border:1px solid #ccc;background:#fff;border-radius:6px;cursor:pointer">Clear cache & reload</button>
      </div>
    </div>`;
}

