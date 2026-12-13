import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import viteCompression from "vite-plugin-compression";
import { visualizer } from "rollup-plugin-visualizer";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mcpPlugin(),
    mode === "development" && componentTagger(),
    mode !== "development" && viteCompression({ algorithm: "gzip", ext: ".gz" }),
    mode !== "development" && viteCompression({ algorithm: "brotliCompress", ext: ".br" }),
    // Bundle analyzer | opt-in via `ANALYZE=1 bun run build`. Emits dist/stats.html.
    process.env.ANALYZE === "1" &&
      visualizer({
        filename: "dist/stats.html",
        template: "treemap",
        gzipSize: true,
        brotliSize: true,
        open: false,
      }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "scheduler", "use-sync-external-store", "@tanstack/react-query", "@radix-ui/react-navigation-menu", "@radix-ui/react-collapsible"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react/jsx-runtime", "@tanstack/react-query", "tesseract.js", "libheif-js/libheif-wasm/libheif-bundle.mjs"],
    force: true,
  },
  // Converter workers load their engines on demand, which needs module-format worker bundles.
  worker: { format: "es" },
  build: {
    cssCodeSplit: true,
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
}));
