import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import viteCompression from "vite-plugin-compression";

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
    mode === "development" && componentTagger(),
    mode !== "development" && viteCompression({ algorithm: "gzip", ext: ".gz" }),
    mode !== "development" && viteCompression({ algorithm: "brotliCompress", ext: ".br" }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "@tanstack/react-query", "@radix-ui/react-navigation-menu", "@radix-ui/react-collapsible"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react/jsx-runtime", "@tanstack/react-query"],
    exclude: ["tesseract.js"],
    force: true,
  },
  build: {
    cssCodeSplit: true,
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (!id.includes("node_modules")) return;
          if (id.includes("react-dom")) return "react-dom";
          if (id.includes("/react/") || id.includes("react/jsx-runtime") || id.includes("scheduler")) return "react";
          if (id.includes("react-router")) return "router";
          if (id.includes("@tanstack/react-query")) return "query";
          if (id.includes("@radix-ui")) return "radix";
          if (id.includes("lucide-react")) return "icons";
          if (id.includes("recharts") || id.includes("d3-")) return "charts";
          if (id.includes("@dnd-kit")) return "dnd";
          if (id.includes("@supabase")) return "supabase";
          if (id.includes("pdf-lib") || id.includes("pdfjs") || id.includes("jspdf")) return "pdf";
          if (id.includes("tesseract.js")) return "ocr";
          if (id.includes("mammoth")) return "docx";
          if (id.includes("xlsx")) return "xlsx";
          if (id.includes("jszip")) return "zip";
          if (id.includes("html2canvas") || id.includes("browser-image-compression")) return "imaging";
          if (id.includes("framer-motion")) return "motion";
          if (id.includes("fuse.js")) return "search";
          if (id.includes("zod") || id.includes("react-hook-form")) return "forms";
        },
      },
    },
  },
}));
