import { LucideIcon, ArrowRight, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { preloadRoute } from "@/lib/routePreload";
import { Badge } from "@/components/ui/badge";
import { getAiCost } from "@/lib/aiToolCosts";
import { useMyCredits } from "@/hooks/useAiCredits";

interface ToolCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  href: string;
  delay?: number;
  isPopular?: boolean;
  isNew?: boolean;
  tags?: string[];
}

// Catalogue flags are editorial, not measured popularity or launch dates.
// Keep the contract for callers but do not display unverified claims.
const ToolCard = ({ title, description, icon: Icon, colorClass, href }: ToolCardProps) => {
  const cssVar = `--${colorClass.replace("bg-", "")}`;
  const aiCost = getAiCost(href);
  const { data: credits } = useMyCredits();
  const balance = credits?.balance ?? 0;
  const insufficient = aiCost != null && balance < aiCost;
  return (
    <Link to={href} className="tool-card group" onPointerEnter={() => preloadRoute(href)}
      onTouchStart={() => preloadRoute(href)} onFocus={() => preloadRoute(href)}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md"
          style={{ background: `hsl(var(${cssVar}) / 0.12)` }}>
          <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" style={{ color: `hsl(var(${cssVar}))` }} />
        </span>
        {aiCost != null ? (
          <Badge className={`border px-2 py-1 text-xs ${insufficient ? "border-destructive/40 bg-destructive/10 text-destructive-text" : "border-primary/40 bg-primary/10 text-primary"}`}
            title={insufficient ? `Needs ${aiCost} AI credit${aiCost > 1 ? "s" : ""} (balance ${balance})` : `Uses ${aiCost} AI credit${aiCost > 1 ? "s" : ""} per run`}>
            <Zap className="mr-1 h-3 w-3" aria-hidden="true" />{aiCost} cr
          </Badge>
        ) : <span className="text-xs font-medium text-muted-foreground">Free</span>}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-sm font-semibold leading-snug text-foreground">{title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <ArrowRight className="h-4 w-4 self-end text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
    </Link>
  );
};
export default ToolCard;
