import { Link } from "react-router-dom";
import { useState } from "react";
import { Sparkles, Github, Twitter, Linkedin, Mail, ChevronDown } from "lucide-react";
import NewsletterSignup from "@/components/NewsletterSignup";
import { allTools } from "@/lib/toolCategories";
import { cn } from "@/lib/utils";

const columns = [
  {
    heading: "Product",
    links: [
      { label: "All Tools", href: "/#tools" },
      { label: "Pricing", href: "/pricing" },
      { label: "Changelog", href: "/changelog" },
      { label: "Roadmap", href: "/roadmap" },
      { label: "Status", href: "/status" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "Docs", href: "/docs" },
      { label: "Help Center", href: "/help" },
      { label: "Blog", href: "/blog" },
      { label: "History", href: "/history" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Careers", href: "/careers" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Trust & Security", href: "/trust" },
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
      { label: "Cookies", href: "/cookies" },
      { label: "GDPR", href: "/gdpr" },
      { label: "Security", href: "/security" },
    ],
  },
];

const socials = [
  { icon: Twitter, href: "https://twitter.com", label: "Twitter" },
  { icon: Github, href: "https://github.com", label: "GitHub" },
  { icon: Linkedin, href: "https://linkedin.com", label: "LinkedIn" },
  { icon: Mail, href: "mailto:hello@doctools.app", label: "Email" },
];

const Footer = () => {
  const [openCol, setOpenCol] = useState<string | null>(null);

  return (
    <footer className="border-t bg-card">
      <div className="container max-w-6xl pb-10 pt-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand block */}
          <div className="md:col-span-4">
            <Link to="/" className="inline-flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
                <Sparkles className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-display text-lg font-bold text-foreground">DocTools</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              {allTools.length}+ free tools for PDF, image, developer and productivity work | All processing happens in your browser.
            </p>
            <div className="mt-5 max-w-xs">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                New tools in your inbox
              </p>
              <NewsletterSignup source="footer" compact />
            </div>
            <div className="mt-5 flex items-center gap-2">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:text-foreground"
                >
                  <s.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Link columns - desktop */}
          <div className="hidden md:col-span-8 md:grid md:grid-cols-4 md:gap-8">
            {columns.map((col) => (
              <div key={col.heading}>
                <h4 className="mb-4 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  {col.heading}
                </h4>
                <ul className="space-y-2.5 text-sm">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link
                        to={l.href}
                        className="text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Link columns - mobile accordion */}
          <div className="md:hidden">
            {columns.map((col) => {
              const isOpen = openCol === col.heading;
              return (
                <div key={col.heading} className="border-b">
                  <button
                    onClick={() => setOpenCol(isOpen ? null : col.heading)}
                    className="flex w-full items-center justify-between py-4 text-left"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                      {col.heading}
                    </span>
                    <ChevronDown
                      className={cn("h-4 w-4 text-muted-foreground transition-transform", isOpen && "rotate-180")}
                    />
                  </button>
                  {isOpen && (
                    <ul className="space-y-2.5 pb-4 text-sm">
                      {col.links.map((l) => (
                        <li key={l.label}>
                          <Link
                            to={l.href}
                            className="text-muted-foreground transition-colors hover:text-foreground"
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
        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t pt-6 md:flex-row md:items-center">
          <p className="text-xs text-muted-foreground/80">
            © {new Date().getFullYear()} DocTools | All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <Link to="/status" className="flex items-center gap-1.5 hover:text-foreground">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              All systems operational
            </Link>
            <span aria-hidden>|</span>
            <span>
              Press{" "}
              <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                ?
              </kbd>{" "}
              for shortcuts
            </span>
            <span aria-hidden>|</span>
            <span>v1.0</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
