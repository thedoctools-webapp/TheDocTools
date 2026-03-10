import { useState, useMemo } from "react";
import { Search, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ToolCard from "./ToolCard";
import { allTools, categories, filterCategories } from "@/lib/toolCategories";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const ToolGrid = () => {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [showPopular, setShowPopular] = useState(false);

  const filteredTools = useMemo(() => {
    let tools = allTools;

    // Category filter
    if (activeFilter !== "all") {
      const filterDef = filterCategories.find((f) => f.value === activeFilter);
      if (filterDef?.match) {
        const matchingCategories = categories.filter((c) =>
          filterDef.match!.includes(c.label)
        );
        tools = matchingCategories.flatMap((c) => c.tools);
      }
    }

    // Popular filter
    if (showPopular) {
      tools = tools.filter((t) => t.isPopular);
    }

    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      tools = tools.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.includes(q))
      );
    }

    return tools;
  }, [search, activeFilter, showPopular]);

  return (
    <section id="tools" className="py-20">
      <div className="container max-w-6xl">
        {/* Section heading */}
        <div className="mb-10 text-center">
          <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
            All Tools
          </h2>
          <p className="mt-2 text-muted-foreground">
            {allTools.length}+ free tools to work with files instantly
          </p>
        </div>

        {/* Search bar */}
        <div className="relative mx-auto mb-6 max-w-xl">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search tools... (e.g. merge, convert, image)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-card border-border"
          />
        </div>

        {/* Filter pills */}
        <div className="mb-8 flex flex-wrap items-center justify-center gap-2">
          {filterCategories.map((filter) => (
            <button
              key={filter.value}
              onClick={() => setActiveFilter(filter.value)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200",
                activeFilter === filter.value
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              )}
            >
              {filter.label}
            </button>
          ))}

          <button
            onClick={() => setShowPopular(!showPopular)}
            className={cn(
              "ml-2 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200",
              showPopular
                ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Popular
          </button>
        </div>

        {/* Tool grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          <AnimatePresence mode="popLayout">
            {filteredTools.map((tool, index) => (
              <motion.div
                key={tool.title}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2, delay: index * 0.015 }}
              >
                <ToolCard {...tool} delay={0} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Empty state */}
        {filteredTools.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="py-20 text-center"
          >
            <Search className="mx-auto mb-4 h-10 w-10 text-muted-foreground/50" />
            <h3 className="text-lg font-semibold text-foreground">No tools found</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your search or filters
            </p>
          </motion.div>
        )}
      </div>
    </section>
  );
};

export default ToolGrid;
