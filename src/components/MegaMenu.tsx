import { Link } from "react-router-dom";
import { useState } from "react";
import { ChevronDown, ArrowRight, FileText, Image as ImageIcon, Code, Zap, Repeat, Calculator, LucideIcon } from "lucide-react";
import { allTools, filterCategories } from "@/lib/toolCategories";
import { cn } from "@/lib/utils";

interface CatRow {
  title: string;
  desc: string;
  icon: LucideIcon;
  filter: string;
}

const CATS: CatRow[] = [
  { title: "PDF Tools", desc: "Merge, split, edit and convert PDFs", icon: FileText, filter: "pdf" },
  { title: "Image Tools", desc: "Convert, resize and optimize images", icon: ImageIcon, filter: "image" },
  { title: "Developer Tools", desc: "JSON, formatters, encoders, hashes", icon: Code, filter: "dev" },
  { title: "Generators", desc: "QR, passwords, lorem, random data", icon: Zap, filter: "productivity" },
  { title: "Converters", desc: "Units, time zones, formats", icon: Repeat, filter: "convert" },
  { title: "Calculators", desc: "Loan, BMI, percentage, scientific", icon: Calculator, filter: "productivity" },
];

const toolsForFilter = (value: string) => {
  const def = filterCategories.find((f) => f.value === value);
  if (!def?.match) return allTools;
  const labels = new Set(def.match);
  return allTools.filter((t) => {
    return def.match!.some((label) => {
      // categories are flattened; rough match on tag/title containing filter slug
      return labels.has(label);
    });
  });
};

const MegaMenu = () => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(CATS[0].filter);
  const tools = toolsForFilter(active).slice(0, 8);

  return (
    <div className="relative" onMouseLeave={() => setOpen(false)}>
      <button
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        className={cn(
          "inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium transition-colors",
          open ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground"
        )}
        aria-expanded={open}
      >
        All Tools <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute left-1/2 top-full z-50 mt-2 w-[720px] -translate-x-1/4 animate-fade-in-up rounded-2xl border bg-popover shadow-floating">
          <div className="grid grid-cols-[220px_1fr]">
            <div className="border-r p-2">
              {CATS.map((c) => {
                const Icon = c.icon;
                const isActive = c.filter === active;
                return (
                  <button
                    key={c.title}
                    onMouseEnter={() => setActive(c.filter)}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded-lg p-2.5 text-left transition-colors",
                      isActive ? "bg-accent" : "hover:bg-accent/60"
                    )}
                  >
                    <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground">{c.title}</div>
                      <div className="truncate text-[11px] text-muted-foreground">{c.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="p-3">
              <div className="grid grid-cols-2 gap-1">
                {tools.map((t) => {
                  const Icon = t.icon;
                  return (
                    <Link
                      key={t.href}
                      to={t.href}
                      onClick={() => setOpen(false)}
                      className="group flex items-center gap-2.5 rounded-lg p-2 transition-colors hover:bg-accent"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <span className="truncate text-sm text-foreground">{t.title}</span>
                    </Link>
                  );
                })}
              </div>
              <Link
                to="/tools"
                onClick={() => setOpen(false)}
                className="mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-primary hover:underline"
              >
                Browse all {allTools.length}+ tools <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MegaMenu;
