import ToolCard from "./ToolCard";
import { allTools } from "@/lib/toolCategories";

const ToolGrid = () => {
  let globalIndex = 0;

  return (
    <section id="tools" className="py-20">
      <div className="container max-w-6xl">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {allTools.map((tool) => {
            const delay = 0.02 * globalIndex++;
            return <ToolCard key={tool.title} {...tool} delay={delay} />;
          })}
        </div>
      </div>
    </section>
  );
};

export default ToolGrid;
