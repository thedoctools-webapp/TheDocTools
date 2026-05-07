import { motion } from "framer-motion";
import {
  FileText, Image, Code, Zap, Repeat, Calculator, LucideIcon,
} from "lucide-react";
import { categories, filterCategories, allTools } from "@/lib/toolCategories";

interface Cat {
  title: string;
  desc: string;
  icon: LucideIcon;
  filter: string;
}

const cats: Cat[] = [
  { title: "PDF Tools", desc: "Merge, split and edit PDF files", icon: FileText, filter: "pdf" },
  { title: "Image Tools", desc: "Convert, resize and optimize images", icon: Image, filter: "image" },
  { title: "Developer Tools", desc: "JSON, encoding and developer utilities", icon: Code, filter: "dev" },
  { title: "Generators", desc: "QR codes, passwords and random data", icon: Zap, filter: "productivity" },
  { title: "Converters", desc: "Unit, currency and data converters", icon: Repeat, filter: "convert" },
  { title: "Calculators", desc: "Loan, BMI and scientific calculators", icon: Calculator, filter: "productivity" },
];

const countFor = (filterValue: string) => {
  const def = filterCategories.find((f) => f.value === filterValue);
  if (!def?.match) return allTools.length;
  const labels = new Set(def.match);
  return categories.filter((c) => labels.has(c.label)).flatMap((c) => c.tools).length;
};

interface Props {
  onFilterChange?: (filter: string) => void;
}

const CategoryCardsGrid = ({ onFilterChange }: Props) => {
  const handleClick = (filter: string) => {
    onFilterChange?.(filter);
    document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="py-16">
      <div className="container max-w-6xl">
        <div className="mb-10">
          <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
            Browse by category
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Find the right tool for your task
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cats.map((cat, i) => {
            const count = countFor(cat.filter);
            return (
              <motion.button
                key={cat.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05, duration: 0.25 }}
                onClick={() => handleClick(cat.filter)}
                className="group relative flex flex-col gap-3 rounded-2xl border bg-card p-6 text-left transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <cat.icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-semibold text-foreground">{cat.title}</h3>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {count}+ tools
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{cat.desc}</p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default CategoryCardsGrid;
