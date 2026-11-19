import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { allTools, categories } from "@/lib/toolCategories";
import ToolCard from "./ToolCard";

const blocks = [
  {
    title: "PDF Tools",
    desc: "Merge, split, convert and secure PDF files",
    filter: "pdf",
    catLabels: ["Organize PDF", "Optimize PDF", "Convert to PDF", "Convert from PDF", "Edit PDF", "PDF Security"],
  },
  {
    title: "Image Tools",
    desc: "Resize, compress and edit images instantly",
    filter: "image",
    catLabels: ["Image Conversion", "Image Editing", "Image Optimization", "Image Utilities"],
  },
  {
    title: "Developer Tools",
    desc: "Format, encode and debug data and code",
    filter: "dev",
    catLabels: ["JSON Tools", "Encoding Tools", "Code Formatters", "Hash & Security", "Web Utilities"],
  },
  {
    title: "Text & Data Tools",
    desc: "Process, clean and transform text and data",
    filter: "text",
    catLabels: ["Text Tools", "CSV & Data Tools", "Advanced Text & Content"],
  },
];

const pickTools = (catLabels: string[]) => {
  const matching = categories.filter((c) => catLabels.includes(c.label)).flatMap((c) => c.tools);
  const popular = matching.filter((t) => t.isPopular);
  const rest = matching.filter((t) => !t.isPopular);
  return [...popular, ...rest].slice(0, 8);
};

const FeaturedCategorySections = () => (
  <section className="py-20">
    <div className="container max-w-6xl space-y-16">
      {blocks.map((block) => {
        const tools = pickTools(block.catLabels);
        if (!tools.length) return null;
        return (
          <div key={block.title}>
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-foreground">{block.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{block.desc}</p>
              </div>
              <Link
                to={`/?category=${block.filter}#tools`}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {tools.map((t) => (
                <ToolCard key={t.href} {...t} delay={0} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  </section>
);

export default FeaturedCategorySections;
