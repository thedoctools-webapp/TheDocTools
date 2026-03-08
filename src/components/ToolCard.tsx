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

const ToolCard = ({ title, description, icon: Icon, colorClass, href, delay = 0 }: ToolCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      whileHover={{ y: -6, transition: { duration: 0.2 } }}
      className="group cursor-pointer"
    >
      <Link to={href}>
        <div className="relative flex flex-col items-center gap-4 rounded-2xl border bg-card p-6 text-center shadow-sm transition-shadow duration-300 hover:shadow-lg">
          <div
            className={cn(
              "flex h-14 w-14 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110",
              colorClass
            )}
          >
            <Icon className="h-7 w-7 text-white" strokeWidth={1.8} />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{description}</p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};

export default ToolCard;
