// Steel footer: brand + privacy promise, three focused link columns, a compact
// bottom bar. Placeholder links (careers, press, generic socials, dead language
// switch) removed; tool links deep-link into the real /tools catalogue.
import { PAID_PLANS_VISIBLE } from "@/lib/paidPlans";
import { Link } from "react-router-dom";
import { useState } from "react";
import { ChevronDown, ArrowUpRight, Mail } from "lucide-react";
import NewsletterSignup from "@/components/NewsletterSignup";
import { cn } from "@/lib/utils";
import BrandMark from "@/components/BrandMark";
import { allTools } from "@/lib/toolCategories";

const columns = [
  {
    heading: "Tools",
    links: [
      { label: "All tools", href: "/tools" },
      { label: "PDF tools", href: "/tools?cat=pdf" },
      { label: "Image tools", href: "/tools?cat=image" },
      { label: "Developer tools", href: "/tools?cat=dev" },
      { label: "Canvas", href: "/#canvas" },
    ],
  },
  {
    heading: "Product",
    links: [
      ...(PAID_PLANS_VISIBLE ? [{ label: "Pricing", href: "/pricing" }] : []),
      { label: "Changelog", href: "/changelog" },
      { label: "Roadmap", href: "/roadmap" },
      { label: "Docs and API", href: "/docs" },
      { label: "Blog", href: "/blog" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Help center", href: "/help" },
      { label: "Contact", href: "/contact" },
      { label: "Trust center", href: "/trust" },
      { label: "System status", href: "/status" },
    ],
  },
];

const promises = ["Files stay on your device", "No signup needed", "No watermark"];

const Footer = () => {
  const [openCol, setOpenCol] = useState<string | null>(null);
  const count = allTools.length;

  return (
    <footer className="border-t border-border bg-card/40">
      <div className="container max-w-6xl py-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <BrandMark size="md" />
            <p className="mt-4 max-w-sm text-sm text-muted-foreground">
              Private, browser-based tools for documents, images and data. {count} tools, processed locally.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {promises.map((c) => (
                <li key={c} className="rounded-md border border-border bg-background/60 px-2 py-1 font-mono text-[11px] text-muted-foreground">
                  {c}
                </li>
              ))}
            </ul>
            <div className="mt-6 max-w-sm">
              <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-foreground/70">Product updates</p>
              <NewsletterSignup source="footer" compact />
            </div>
          </div>

          {/* Desktop columns */}
          <nav aria-label="Footer" className="hidden gap-8 lg:col-span-7 lg:grid lg:grid-cols-3">
            {columns.map((col) => (
              <div key={col.heading}>
                <h3 className="mb-4 font-mono text-[11px] uppercase tracking-widest text-foreground/70">{col.heading}</h3>
                <ul className="space-y-2.5 text-sm">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link to={l.href} className="group inline-flex min-h-6 items-center gap-1 text-muted-foreground transition-colors hover:text-foreground">
                        {l.label}
                        <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          {/* Mobile accordion */}
          <nav aria-label="Footer" className="lg:hidden">
            {columns.map((col) => {
              const isOpen = openCol === col.heading;
              return (
                <div key={col.heading} className="border-b border-border">
                  <button
                    type="button"
                    onClick={() => setOpenCol(isOpen ? null : col.heading)}
                    aria-expanded={isOpen}
                    className="flex min-h-[48px] w-full items-center justify-between text-left"
                  >
                    <span className="font-mono text-xs uppercase tracking-widest text-foreground/80">{col.heading}</span>
                    <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <ul className="grid grid-cols-2 gap-1 pb-3 text-sm">
                      {col.links.map((l) => (
                        <li key={l.label}>
                          <Link to={l.href} className="flex min-h-[44px] items-center text-muted-foreground hover:text-foreground">
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-border pt-5 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p className="font-mono">© {new Date().getFullYear()} DocTools</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link to="/privacy" className="py-2 hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="py-2 hover:text-foreground">Terms</Link>
            <Link to="/licences" className="py-2 hover:text-foreground">Open-source licences</Link>
            <Link to="/cookies" className="py-2 hover:text-foreground">Cookies</Link>
            <a href="mailto:hello@doctools.app" className="inline-flex items-center gap-1.5 py-2 hover:text-foreground">
              <Mail className="h-3.5 w-3.5" /> hello@doctools.app
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
