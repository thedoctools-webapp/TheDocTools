import { Link } from "react-router-dom";
import { useState } from "react";
import { Sparkles, Github, Twitter, Linkedin, Mail, ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
    heading: "Categories",
    links: [
      { label: "PDF Tools", href: "/#tools" },
      { label: "Image Tools", href: "/#tools" },
      { label: "Developer Tools", href: "/#tools" },
      { label: "Generators", href: "/#tools" },
      { label: "Converters", href: "/#tools" },
      { label: "Calculators", href: "/#tools" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "Docs", href: "/docs" },
      { label: "Blog", href: "/blog" },
      { label: "Help Center", href: "/help" },
      { label: "Tutorials", href: "/tutorials" },
      { label: "Community", href: "/community" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Careers", href: "/careers" },
      { label: "Press Kit", href: "/press" },
      { label: "Brand", href: "/brand" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
      { label: "Cookie Policy", href: "/cookies" },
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
  const [email, setEmail] = useState("");
  const [openCol, setOpenCol] = useState<string | null>(null);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    setEmail("");
  };

  return (
    <footer className="border-t bg-card">
      {/* Newsletter band */}
      <div className="border-b bg-muted/30">
        <div className="container max-w-6xl py-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h3 className="font-display text-lg font-semibold text-foreground">Stay in the loop</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Get new tools, tips and product updates. No spam, unsubscribe anytime.
              </p>
            </div>
            <form onSubmit={handleSubscribe} className="flex w-full max-w-sm gap-2">
              <Input
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-10 bg-background"
              />
              <Button type="submit" className="shrink-0">Subscribe</Button>
            </form>
          </div>
        </div>
      </div>

      {/* Main footer */}
      <div className="container max-w-6xl pb-10 pt-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand block */}
          <div className="md:col-span-3">
            <Link to="/" className="inline-flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
                <Sparkles className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-display text-lg font-bold text-foreground">DocTools</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              {allTools.length}+ free tools for PDF, image, developer and productivity work | All processing happens in your browser.
            </p>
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
          <div className="hidden md:col-span-9 md:grid md:grid-cols-5 md:gap-8">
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
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              All systems operational
            </Link>
            <span aria-hidden>|</span>
            <span>Made for the web</span>
            <span aria-hidden>|</span>
            <span>v1.0</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
