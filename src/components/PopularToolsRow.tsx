import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { allTools } from "@/lib/toolCategories";
import ToolCard from "./ToolCard";

const PopularToolsRow = () => {
  const popular = allTools.filter((t) => t.isPopular).slice(0, 8);

  return (
    <section className="py-16 bg-muted/30">
      <div className="container max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-8 flex items-center gap-2"
        >
          <Sparkles className="h-5 w-5 text-amber-500" />
          <h2 className="font-display text-2xl font-bold text-foreground">Popular Tools</h2>
        </motion.div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {popular.map((tool) => (
            <ToolCard key={tool.href} {...tool} delay={0} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default PopularToolsRow;
