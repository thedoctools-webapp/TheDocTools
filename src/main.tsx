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
import { installDiagnostics } from "./lib/diagnostics";
import { installWebVitals } from "./lib/webVitals";
import { initSentry } from "./lib/sentry";
import { installAnalytics } from "./lib/analytics/track";
import { initI18n } from "./lib/i18n";
import { initMonitoring } from "./lib/monitoring";
import { validateToolsSchema } from "./lib/monitoring/schemaValidator";

installErrorReporter();
installGlobalErrorHandlers();
installDiagnostics();
installWebVitals();
installAnalytics();
initSentry();
initMonitoring();
initI18n().catch(() => {});
// Fire-and-forget: surfaces schema drift to the admin banner on boot.
validateToolsSchema().catch(() => {});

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

// Chunk-load recovery: hard-reload once when a stale bundle is referenced.
window.addEventListener("error", (e) => {
  const msg = e.message || "";
  if (/Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module/i.test(msg)) {
    if (!sessionStorage.getItem("chunk-reload")) {
      sessionStorage.setItem("chunk-reload", "1");
      location.reload();
    }
  }
});
window.addEventListener("load", () => sessionStorage.removeItem("chunk-reload"));

const rootEl = document.getElementById("root")!;
try {
  createRoot(rootEl).render(
    <HelmetProvider>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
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

