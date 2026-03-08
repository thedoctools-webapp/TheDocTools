import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        display: ["Space Grotesk", "sans-serif"],
        body: ["Inter", "sans-serif"],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        tool: {
          merge: "hsl(var(--tool-merge))",
          split: "hsl(var(--tool-split))",
          compress: "hsl(var(--tool-compress))",
          "pdf-word": "hsl(var(--tool-pdf-word))",
          "word-pdf": "hsl(var(--tool-word-pdf))",
          "jpg-pdf": "hsl(var(--tool-jpg-pdf))",
          "pdf-jpg": "hsl(var(--tool-pdf-jpg))",
          rotate: "hsl(var(--tool-rotate))",
          watermark: "hsl(var(--tool-watermark))",
          protect: "hsl(var(--tool-protect))",
          unlock: "hsl(var(--tool-unlock))",
          ocr: "hsl(var(--tool-ocr))",
          organize: "hsl(var(--tool-organize))",
          remove: "hsl(var(--tool-remove))",
          extract: "hsl(var(--tool-extract))",
          optimize: "hsl(var(--tool-optimize))",
          repair: "hsl(var(--tool-repair))",
          "ppt-pdf": "hsl(var(--tool-ppt-pdf))",
          "excel-pdf": "hsl(var(--tool-excel-pdf))",
          "html-pdf": "hsl(var(--tool-html-pdf))",
          "pdf-ppt": "hsl(var(--tool-pdf-ppt))",
          "pdf-excel": "hsl(var(--tool-pdf-excel))",
          "pdf-pdfa": "hsl(var(--tool-pdf-pdfa))",
          "page-numbers": "hsl(var(--tool-page-numbers))",
          crop: "hsl(var(--tool-crop))",
          edit: "hsl(var(--tool-edit))",
          sign: "hsl(var(--tool-sign))",
          redact: "hsl(var(--tool-redact))",
          compare: "hsl(var(--tool-compare))",
          scan: "hsl(var(--tool-scan))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
