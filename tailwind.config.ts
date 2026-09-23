import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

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
        display: ["JetBrains Mono", "ui-monospace", "monospace"],
        body: ["Work Sans", "Inter", "sans-serif"],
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
          text: "hsl(var(--destructive-text))",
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
        role: {
          document: {
            DEFAULT: "hsl(var(--role-document))",
            subtle: "hsl(var(--role-document-subtle))",
            border: "hsl(var(--role-document-border))",
            foreground: "hsl(var(--role-document-foreground))",
          },
          image: {
            DEFAULT: "hsl(var(--role-image))",
            subtle: "hsl(var(--role-image-subtle))",
            border: "hsl(var(--role-image-border))",
            foreground: "hsl(var(--role-image-foreground))",
          },
          text: {
            DEFAULT: "hsl(var(--role-text))",
            subtle: "hsl(var(--role-text-subtle))",
            border: "hsl(var(--role-text-border))",
            foreground: "hsl(var(--role-text-foreground))",
          },
          data: {
            DEFAULT: "hsl(var(--role-data))",
            subtle: "hsl(var(--role-data-subtle))",
            border: "hsl(var(--role-data-border))",
            foreground: "hsl(var(--role-data-foreground))",
          },
          dev: {
            DEFAULT: "hsl(var(--role-dev))",
            subtle: "hsl(var(--role-dev-subtle))",
            border: "hsl(var(--role-dev-border))",
            foreground: "hsl(var(--role-dev-foreground))",
          },
          productivity: {
            DEFAULT: "hsl(var(--role-productivity))",
            subtle: "hsl(var(--role-productivity-subtle))",
            border: "hsl(var(--role-productivity-border))",
            foreground: "hsl(var(--role-productivity-foreground))",
          },
          security: {
            DEFAULT: "hsl(var(--role-security))",
            subtle: "hsl(var(--role-security-subtle))",
            border: "hsl(var(--role-security-border))",
            foreground: "hsl(var(--role-security-foreground))",
          },
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
          subtle: "hsl(var(--success-subtle))",
          border: "hsl(var(--success-border))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
          subtle: "hsl(var(--warning-subtle))",
          border: "hsl(var(--warning-border))",
        },
        info: {
          DEFAULT: "hsl(var(--info))",
          foreground: "hsl(var(--info-foreground))",
          subtle: "hsl(var(--info-subtle))",
          border: "hsl(var(--info-border))",
        },
        danger: {
          DEFAULT: "hsl(var(--danger))",
          foreground: "hsl(var(--danger-foreground))",
          subtle: "hsl(var(--danger-subtle))",
          border: "hsl(var(--danger-border))",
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
        xs: "var(--radius-xs)",
        sm: "calc(var(--radius) - 4px)",
        md: "calc(var(--radius) - 2px)",
        lg: "var(--radius)",
        xl: "var(--radius-xl)",
        "2xl": "var(--radius-2xl)",
      },
      spacing: {
        "7": "var(--space-7)",
        "14": "var(--space-14)",
        "18": "4.5rem",
        "22": "5.5rem",
      },
      opacity: {
        disabled: "0.5",
        muted: "0.7",
        hover: "0.9",
        pressed: "0.85",
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        soft: "var(--shadow-sm)",
        elevated: "var(--shadow-md)",
        floating: "var(--shadow-lg)",
        overlay: "var(--shadow-xl)",
        popover: "var(--shadow-2xl)",
        inner: "var(--shadow-inner)",
        glow: "var(--shadow-glow)",
        focus: "var(--shadow-focus)",
      },
      backgroundImage: {
        "gradient-primary": "var(--gradient-primary)",
        "gradient-hero": "var(--gradient-hero)",
        "gradient-surface": "var(--gradient-surface)",
      },
      transitionTimingFunction: {
        "out-expo": "var(--ease-out-expo)",
        apple: "var(--ease-apple)",
        "in-out-soft": "var(--ease-in-out)",
        spring: "var(--ease-spring)",
      },
      transitionDuration: {
        instant: "var(--duration-instant)",
        fast: "var(--duration-fast)",
        base: "var(--duration-base)",
        slow: "var(--duration-slow)",
        slower: "var(--duration-slower)",
      },
      zIndex: {
        base: "0",
        dropdown: "40",
        sticky: "50",
        drawer: "60",
        overlay: "65",
        modal: "70",
        popover: "75",
        toast: "80",
        tooltip: "90",
      },
      fontSize: {
        "display-sm": ["var(--text-display-sm)", { lineHeight: "var(--leading-tight)", letterSpacing: "var(--tracking-tight)" }],
        "display-md": ["var(--text-display-md)", { lineHeight: "var(--leading-tight)", letterSpacing: "var(--tracking-tight)" }],
        "display-lg": ["var(--text-display-lg)", { lineHeight: "var(--leading-tight)", letterSpacing: "var(--tracking-tighter)" }],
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
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "fade-in-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.95)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "tab-settle": {
          "0%": { transform: "translateY(-2px) scale(0.98)", boxShadow: "0 0 0 0 hsl(var(--primary) / 0)" },
          "40%": { transform: "translateY(0) scale(1)", boxShadow: "0 0 0 4px hsl(var(--primary) / 0.18)" },
          "100%": { transform: "translateY(0) scale(1)", boxShadow: "0 0 0 0 hsl(var(--primary) / 0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.2s ease-out",
        "fade-in-up": "fade-in-up 0.3s ease-out",
        "scale-in": "scale-in 0.2s ease-out",
        "tab-settle": "tab-settle 620ms cubic-bezier(0.32, 0.72, 0, 1)",
        shimmer: "shimmer 1.6s infinite",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
