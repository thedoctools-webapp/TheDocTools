import { Link } from "react-router-dom";
import { useState } from "react";
import {
  Github,
  Twitter,
  Linkedin,
  Mail,
  ChevronDown,
  Globe,
  ArrowRight,
} from "lucide-react";
import NewsletterSignup from "@/components/NewsletterSignup";
import { allTools } from "@/lib/toolCategories";
import { cn } from "@/lib/utils";
import BrandMark from "@/components/BrandMark";
import TrustStrip from "@/components/footer/TrustStrip";

const columns = [
  {
    heading: "Product",
    links: [
      { label: "All Tools", href: "/#tools" },
      { label: "Pricing", href: "/pricing" },
      { label: "Changelog", href: "/changelog" },
      { label: "Roadmap", href: "/roadmap" },
      { label: "What's new", href: "/changelog" },
    ],
  },
  {
    heading: "Solutions",
    links: [
      { label: "For Developers", href: "/?category=dev#tools" },
      { label: "For Designers", href: "/?category=design#tools" },
      { label: "For Legal", href: "/?category=pdf#tools" },
      { label: "For Ops", href: "/?category=productivity#tools" },
      { label: "Compare", href: "/compare" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "Docs", href: "/docs" },
      { label: "Blog", href: "/blog" },
      { label: "Help Center", href: "/help" },
      { label: "API", href: "/docs#api" },
      { label: "Community", href: "/community" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Careers", href: "/careers" },
      { label: "Press", href: "/press" },
      { label: "Trust", href: "/trust" },
    ],
  },
];

const socials = [
  { icon: Twitter, href: "https://twitter.com", label: "Twitter" },
  { icon: Github, href: "https://github.com", label: "GitHub" },
  { icon: Linkedin, href: "https://linkedin.com", label: "LinkedIn" },
  { icon: Mail, href: "mailto:hello@doctools.app", label: "Email" },
];

const chips = ["No upload", "No signup", "No watermark"];

const Footer = () => {
  const [openCol, setOpenCol] = useState<string | null>(null);

  return (
    <footer className="relative border-t bg-card/50">
      {/* Ambient top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent_0%,hsl(var(--primary)/0.4)_50%,transparent_100%)]"
      />

      {/* Trust strip */}
      <TrustStrip />

      <div className="container max-w-6xl pb-10 pt-12">
        {/* Zone 1 + 2: Brand + link columns */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Brand block */}
          <div className="lg:col-span-4">
            <BrandMark size="md" />
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              Private, browser-based tools for professionals. {allTools.length}+ utilities. Zero uploads.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                >
                  <span className="h-1 w-1 rounded-full bg-primary" /> {c}
                </span>
              ))}
            </div>

            <div className="mt-6 max-w-sm">
              <label htmlFor="footer-newsletter" className="mb-2 block text-[11px] font-semibold uppercase tracking-widest text-foreground/70">
                Get weekly tools
              </label>
              <NewsletterSignup source="footer" compact />
              <p className="mt-1.5 text-[10px] text-muted-foreground/80">
                1 email a week. Unsubscribe anytime.
              </p>
            </div>

            <div className="mt-6 flex items-center gap-1.5">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-all hover:-translate-y-0.5 hover:bg-accent hover:text-foreground"
                >
                  <s.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Link columns - desktop */}
          <div className="hidden lg:col-span-8 lg:grid lg:grid-cols-4 lg:gap-8">
            {columns.map((col) => (
              <div key={col.heading}>
                <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-widest text-foreground/70">
                  {col.heading}
                </h3>
                <ul className="space-y-2.5 text-sm">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link
                        to={l.href}
                        className="group inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {l.label}
                        <ArrowRight className="h-3 w-3 opacity-0 -translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Link columns - mobile accordion */}
          <div className="lg:hidden">
            {columns.map((col) => {
              const isOpen = openCol === col.heading;
              return (
                <div key={col.heading} className="border-b border-border/60">
                  <button
                    onClick={() => setOpenCol(isOpen ? null : col.heading)}
                    aria-expanded={isOpen}
                    className="flex min-h-[48px] w-full items-center justify-between py-3 text-left"
                  >
                    <span className="text-xs font-semibold uppercase tracking-widest text-foreground/70">
                      {col.heading}
                    </span>
                    <ChevronDown
                      className={cn("h-4 w-4 text-muted-foreground transition-transform", isOpen && "rotate-180")}
                    />
                  </button>
                  {isOpen && (
                    <ul className="space-y-2 pb-4 pl-1 text-sm">
                      {col.links.map((l) => (
                        <li key={l.label}>
                          <Link
                            to={l.href}
                            className="block py-1.5 text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-border/60 pt-5 md:flex-row md:items-center">
          <p className="text-xs text-muted-foreground/80">
            © {new Date().getFullYear()} DocTools · v1.0
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 hover:text-foreground"
              aria-label="Change language (English)"
            >
              <Globe className="h-3.5 w-3.5" /> English
            </button>
            <span className="h-3 w-px bg-border/60" aria-hidden />
            <Link to="/status" className="inline-flex items-center gap-1.5 hover:text-foreground">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Operational
            </Link>
            <span className="h-3 w-px bg-border/60" aria-hidden />
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
            <Link to="/cookies" className="hover:text-foreground">Cookies</Link>
            <Link to="/trust" className="hover:text-foreground">Trust</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
