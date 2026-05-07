import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { allTools } from "@/lib/toolCategories";

const PopularToolsRow = () => {
  const popular = allTools.filter((t) => t.isPopular).slice(0, 8);

  return (
    <section className="py-16">
      <div className="container max-w-6xl">
        <div className="mb-8">
          <h2 className="font-display text-2xl font-bold text-foreground">Popular tools</h2>
          <p className="mt-1 text-sm text-muted-foreground">Most used by people like you</p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {popular.map((tool, i) => {
            const Icon = tool.icon;
            const cssVar = `--${tool.colorClass.replace("bg-", "")}`;
            return (
              <motion.div
                key={tool.href}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.04, duration: 0.25 }}
              >
                <Link
                  to={tool.href}
                  className="group flex h-full items-start gap-4 rounded-2xl border bg-card p-5 transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: `hsl(var(${cssVar}) / 0.12)` }}
                  >
                    <Icon className="h-5 w-5" style={{ color: `hsl(var(${cssVar}))` }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-[15px] font-semibold text-foreground">{tool.title}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">{tool.description}</p>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground/40 transition-all group-hover:text-primary group-hover:translate-x-0.5" />
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default PopularToolsRow;
