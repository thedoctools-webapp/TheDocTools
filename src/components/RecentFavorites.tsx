import { Link } from "react-router-dom";
import { Clock, Star } from "lucide-react";
import { allTools } from "@/lib/toolCategories";
import { useRecentTools } from "@/hooks/useRecentTools";
import { useFavoriteTools } from "@/hooks/useFavoriteTools";

const ToolRow = ({ href }: { href: string }) => {
  const tool = allTools.find((t) => t.href === href);
  if (!tool) return null;
  const Icon = tool.icon;
  const cssVar = `--${tool.colorClass.replace("bg-", "")}`;
  return (
    <Link
      to={tool.href}
      className="flex h-12 items-center gap-3 rounded-lg border border-transparent px-3 text-sm text-foreground transition-all duration-150 hover:border-primary/30 hover:bg-accent"
    >
      <div
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
        style={{ background: `hsl(var(${cssVar}) / 0.12)` }}
      >
        <Icon className="h-4 w-4" style={{ color: `hsl(var(${cssVar}))` }} />
      </div>
      <span className="truncate font-medium">{tool.title}</span>
    </Link>
  );
};

const Empty = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
    {children}
  </div>
);

const RecentFavorites = () => {
  const { recentHrefs } = useRecentTools();
  const { favorites } = useFavoriteTools();

  return (
    <section className="py-16">
      <div className="container max-w-6xl">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div>
            <div className="mb-4 flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg font-semibold text-foreground">Recently used</h2>
            </div>
            {recentHrefs.length > 0 ? (
              <div className="space-y-1.5">
                {recentHrefs.slice(0, 6).map((h) => (
                  <ToolRow key={h} href={h} />
                ))}
              </div>
            ) : (
              <Empty>No recent tools yet. Start using tools to see them here.</Empty>
            )}
          </div>

          <div>
            <div className="mb-4 flex items-center gap-2">
              <Star className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg font-semibold text-foreground">Favorites</h2>
            </div>
            {favorites.length > 0 ? (
              <div className="space-y-1.5">
                {favorites.slice(0, 6).map((h) => (
                  <ToolRow key={h} href={h} />
                ))}
              </div>
            ) : (
              <Empty>Mark tools as favorites to access them quickly.</Empty>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default RecentFavorites;
