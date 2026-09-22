import { useState, useMemo } from "react";
import { Search, Sparkles, Star, Clock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ToolCard from "./ToolCard";
import { allTools, categories, filterCategories } from "@/lib/toolCategories";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useFavoriteTools } from "@/hooks/useFavoriteTools";
import { useRecentTools } from "@/hooks/useRecentTools";

interface ToolGridProps {
  initialFilter?: string;
  activeFilter?: string;
  onFilterChange?: (filter: string) => void;
}

const ToolGrid = ({
  initialFilter = "all",
  activeFilter: controlledFilter,
  onFilterChange,
}: ToolGridProps) => {
  const [internalFilter, setInternalFilter] = useState(initialFilter);
  const activeFilter = controlledFilter ?? internalFilter;

  const setActiveFilter = (filter: string) => {
    if (controlledFilter === undefined) {
      setInternalFilter(filter);
    }
    onFilterChange?.(filter);
  };

  const [search, setSearch] = useState("");
  const [showPopular, setShowPopular] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const { favorites, isFavorite } = useFavoriteTools();
  const { recentHrefs } = useRecentTools();

  const filteredTools = useMemo(() => {
    let tools = allTools;

    if (showFavorites) {
      tools = tools.filter((t) => favorites.includes(t.href));
      return tools;
    }

    if (showRecent) {
      return recentHrefs
        .map((href) => allTools.find((t) => t.href === href))
        .filter(Boolean) as typeof allTools;
    }

    if (activeFilter !== "all") {
      const filterDef = filterCategories.find((f) => f.value === activeFilter);
      if (filterDef?.match) {
        const matchingCategories = categories.filter((c) =>
          filterDef.match!.includes(c.label)
        );
        tools = matchingCategories.flatMap((c) => c.tools);
      }
    }

    if (showPopular) {
      tools = tools.filter((t) => t.isPopular);
    }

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
  }, [search, activeFilter, showPopular, showFavorites, showRecent, favorites, recentHrefs]);

  const handleSpecialFilter = (type: "favorites" | "recent" | "popular") => {
    if (type === "favorites") {
      setShowFavorites(!showFavorites);
      setShowRecent(false);
      setShowPopular(false);
    } else if (type === "recent") {
      setShowRecent(!showRecent);
      setShowFavorites(false);
      setShowPopular(false);
    } else {
      setShowPopular(!showPopular);
      setShowFavorites(false);
      setShowRecent(false);
    }
  };

  return (
    <section id="tools" className="py-20">
      <div className="container max-w-6xl">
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
            aria-label="Search tools"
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
              onClick={() => {
                setActiveFilter(filter.value);
                setShowFavorites(false);
                setShowRecent(false);
              }}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200",
                activeFilter === filter.value && !showFavorites && !showRecent
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              )}
            >
              {filter.label}
            </button>
          ))}

          {/* Special filters */}
          <button
            onClick={() => handleSpecialFilter("popular")}
            className={cn(
              "ml-1 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200",
              showPopular
                ? "bg-warning-subtle text-warning"
                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Popular
          </button>

          {favorites.length > 0 && (
            <button
              onClick={() => handleSpecialFilter("favorites")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200",
                showFavorites
                  ? "bg-danger-subtle text-danger"
                  : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              )}
            >
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              Favorites
            </button>
          )}

          {recentHrefs.length > 0 && (
            <button
              onClick={() => handleSpecialFilter("recent")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200",
                showRecent
                  ? "bg-info-subtle text-info"
                  : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              )}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Recent
            </button>
          )}
        </div>

        {/* Tool grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          <AnimatePresence mode="popLayout">
            {filteredTools.map((tool, index) => (
              <motion.div
                key={tool.href}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2, delay: index * 0.01 }}
              >
                <ToolCard {...tool} delay={0} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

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
