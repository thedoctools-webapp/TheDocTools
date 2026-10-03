import { motion } from "framer-motion";
import { LucideIcon, Sparkles, ArrowRight, Zap } from "lucide-react";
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

const cssVarFromClass = (colorClass: string) =>
  `--${colorClass.replace("bg-", "")}`;

const ToolCard = ({ title, description, icon: Icon, colorClass, href, delay = 0, isPopular, isNew }: ToolCardProps) => {
  const cssVar = cssVarFromClass(colorClass);
  const aiCost = getAiCost(href);
  const { data: credits } = useMyCredits();
  const balance = credits?.balance ?? 0;
  const insufficient = aiCost != null && balance < aiCost;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="group"
    >
      <Link to={href} className="block h-full" onPointerEnter={() => preloadRoute(href)} onTouchStart={() => preloadRoute(href)} onFocus={() => preloadRoute(href)}>
        <div className="relative flex h-full flex-col gap-3 overflow-hidden rounded-xl border bg-card p-5 transition-all [transition-duration:250ms] hover:shadow-xl hover:shadow-primary/5 glow-ring">
          {/* Gradient background overlay */}
          <div
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{
              background: `linear-gradient(135deg, hsl(var(${cssVar}) / 0.06) 0%, transparent 60%)`,
            }}
          />

          {/* Top accent line */}
          <div
            className="pointer-events-none absolute left-0 right-0 top-0 h-[2px] origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
            style={{
              background: `linear-gradient(90deg, hsl(var(${cssVar})), hsl(var(${cssVar}) / 0.2))`,
            }}
          />

          {/* Badges */}
          {(isNew || isPopular || aiCost != null) && (
            <div className="absolute right-3 top-3 z-10 flex gap-1.5">
              {aiCost != null && (
                <Badge
                  className={`text-[10px] px-1.5 py-0 border ${
                    insufficient
                      ? "border-destructive/40 bg-destructive/10 text-destructive-text"
                      : "border-primary/40 bg-primary/10 text-primary"
                  }`}
                  title={insufficient ? `Needs ${aiCost} AI credit${aiCost > 1 ? "s" : ""} (balance ${balance})` : `Uses ${aiCost} AI credit${aiCost > 1 ? "s" : ""} per run`}
                >
                  <Zap className="mr-0.5 h-2.5 w-2.5" aria-hidden="true" />
                  {aiCost} cr
                </Badge>
              )}
              {isNew && (
                <Badge className="border border-success-border bg-success-subtle text-success text-[10px] px-1.5 py-0">
                  <span aria-hidden="true" className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-success" />
                  New
                </Badge>
              )}
              {isPopular && (
                <Badge className="border border-warning-border bg-warning-subtle text-warning text-[10px] px-1.5 py-0">
                  <Sparkles className="mr-0.5 h-2.5 w-2.5" aria-hidden="true" />
                  Popular
                </Badge>
              )}
            </div>
          )}

          {/* Icon + Arrow row */}
          <div className="relative flex items-center justify-between">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110"
              style={{ background: `hsl(var(${cssVar}) / 0.12)` }}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={1.8}
                style={{ color: `hsl(var(${cssVar}))` }}
              />
            </div>
            <ArrowRight
              className="h-4 w-4 text-muted-foreground/0 transition-all duration-300 group-hover:text-muted-foreground group-hover:translate-x-0 -translate-x-1"
              strokeWidth={2}
            />
          </div>

          {/* Text */}
          <div className="relative flex-1">
            <h3 className="font-display text-[15px] font-bold text-foreground leading-tight">{title}</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground line-clamp-2">{description}</p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};

export default ToolCard;