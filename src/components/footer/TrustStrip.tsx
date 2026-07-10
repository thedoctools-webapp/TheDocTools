import { ShieldCheck, Lock, Globe, Accessibility } from "lucide-react";
import { Link } from "react-router-dom";

const badges = [
  { icon: ShieldCheck, label: "SOC 2", sub: "Ready", href: "/trust" },
  { icon: Lock, label: "GDPR", sub: "Compliant", href: "/gdpr" },
  { icon: Globe, label: "ISO 27001", sub: "In progress", href: "/trust" },
  { icon: Accessibility, label: "WCAG 2.2", sub: "AA target", href: "/accessibility" },
];

const TrustStrip = () => (
  <div className="border-t bg-gradient-to-b from-transparent to-muted/20">
    <div className="container max-w-6xl py-6">
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto md:grid md:snap-none md:grid-cols-4 md:gap-4 md:overflow-visible">
        {badges.map((b) => {
          const Icon = b.icon;
          return (
            <Link
              key={b.label}
              to={b.href}
              className="group flex min-w-[220px] snap-start items-center gap-3 rounded-xl border border-border/70 bg-card/60 px-3.5 py-3 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-card md:min-w-0"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="h-4 w-4" strokeWidth={1.9} />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">{b.label}</div>
                <div className="truncate text-[11px] text-muted-foreground">{b.sub}</div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  </div>
);

export default TrustStrip;
