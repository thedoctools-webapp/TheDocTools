import { motion } from "framer-motion";
import { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface ToolCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  href: string;
  delay?: number;
}

/**
 * Derives the CSS custom-property name from the Tailwind bg class.
 * e.g. "bg-tool-merge" → "--tool-merge"
 */
const cssVarFromClass = (colorClass: string) =>
  `--${colorClass.replace("bg-", "")}`;

const ToolCard = ({ title, description, icon: Icon, colorClass, href, delay = 0 }: ToolCardProps) => {
  const cssVar = cssVarFromClass(colorClass);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="group"
    >
      <Link to={href} className="block h-full">
        <div
          className="relative flex h-full flex-col gap-3 overflow-hidden rounded-lg border bg-card p-6 transition-all duration-300 hover:shadow-lg"
          style={{
            // Glow shadow on hover is handled via the pseudo-element below
          }}
        >
          {/* Gradient background overlay — visible on hover */}
          <div
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{
              background: `linear-gradient(135deg, hsl(var(${cssVar}) / 0.08) 0%, hsl(var(${cssVar}) / 0.03) 60%, transparent 100%)`,
            }}
          />

          {/* Glow border effect on hover */}
          <div
            className="pointer-events-none absolute inset-0 rounded-lg opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{
              boxShadow: `0 0 20px -4px hsl(var(${cssVar}) / 0.25), 0 0 40px -8px hsl(var(${cssVar}) / 0.15)`,
            }}
          />

          {/* Top accent line */}
          <div
            className="pointer-events-none absolute left-0 right-0 top-0 h-[2px] origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
            style={{
              background: `linear-gradient(90deg, hsl(var(${cssVar})), hsl(var(${cssVar}) / 0.3))`,
            }}
          />

          <div className="relative">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110"
              style={{
                background: `hsl(var(${cssVar}) / 0.1)`,
              }}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={1.8}
                style={{ color: `hsl(var(${cssVar}))` }}
              />
            </div>
          </div>
          <div className="relative">
            <h3 className="font-display text-lg font-bold text-foreground">{title}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{description}</p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};

export default ToolCard;
