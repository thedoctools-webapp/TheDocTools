import { useMemo } from "react";
import { allTools, categories } from "@/lib/toolCategories";
import ToolCard from "./ToolCard";

interface RelatedToolsGridProps {
  currentToolHref: string;
  maxTools?: number;
}

const RelatedToolsGrid = ({ currentToolHref, maxTools = 4 }: RelatedToolsGridProps) => {
  const related = useMemo(() => {
    const currentCategory = categories.find((c) => c.tools.some((t) => t.href === currentToolHref));
    if (!currentCategory) return allTools.filter((t) => t.href !== currentToolHref).slice(0, maxTools);
    const sameCategory = currentCategory.tools.filter((t) => t.href !== currentToolHref);
    const others = allTools.filter((t) => t.href !== currentToolHref && !sameCategory.includes(t));
    return [...sameCategory, ...others].slice(0, maxTools);
  }, [currentToolHref, maxTools]);

  return (
    <div className="mt-12 border-t pt-10">
      <h2 className="font-display text-xl font-bold text-foreground mb-4">Related Tools</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {related.map((tool) => (
          <ToolCard key={tool.href} {...tool} delay={0} />
        ))}
      </div>
    </div>
  );
};

export default RelatedToolsGrid;
