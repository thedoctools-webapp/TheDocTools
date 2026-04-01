import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  FileText, Image, Code, Zap, Repeat, Calculator,
} from "lucide-react";

const cats = [
  {
    title: "PDF Tools",
    desc: "Merge, split, compress, convert and edit PDFs",
    icon: FileText,
    href: "#tools",
    filter: "pdf",
    count: "50+",
  },
  {
    title: "Image Tools",
    desc: "Convert, resize, compress and edit images",
    icon: Image,
    href: "#tools",
    filter: "image",
    count: "30+",
  },
  {
    title: "Developer Tools",
    desc: "JSON, encoding, hashing and formatting utilities",
    icon: Code,
    href: "#tools",
    filter: "dev",
    count: "37+",
  },
  {
    title: "Generators",
    desc: "QR codes, barcodes, passwords and random data",
    icon: Zap,
    href: "#tools",
    filter: "productivity",
    count: "15+",
  },
  {
    title: "Converters",
    desc: "Unit, currency, temperature and data converters",
    icon: Repeat,
    href: "#tools",
    filter: "convert",
    count: "20+",
  },
  {
    title: "Calculators",
    desc: "Percentage, BMI, loan and scientific calculators",
    icon: Calculator,
    href: "#tools",
    filter: "productivity",
    count: "10+",
  },
];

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
        <div className="mb-10 text-center">
          <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
            Browse by Category
          </h2>
          <p className="mt-2 text-muted-foreground">
            Find the right tool for your task
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cats.map((cat, i) => (
            <motion.button
              key={cat.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              onClick={() => handleClick(cat.filter)}
              className="group relative flex items-start gap-4 rounded-xl border bg-card p-6 text-left transition-all duration-300 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 transition-transform duration-300 group-hover:scale-110">
                <cat.icon className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base font-bold text-foreground">{cat.title}</h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {cat.count}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{cat.desc}</p>
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CategoryCardsGrid;
