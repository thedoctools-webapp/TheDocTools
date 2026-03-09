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
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="group"
    >
      <Link to={href} className="block h-full">
        <div className="flex h-full flex-col gap-3 rounded-lg bg-card p-6 border transition-all duration-300 hover:shadow-md">
          <div className={cn("text-2xl", colorClass.replace("bg-", "text-").replace("-tool-", "-"))}>
            <Icon className="h-8 w-8 text-current" strokeWidth={1.5} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-foreground">{title}</h3>
            <p className="mt-1 text-[13px] text-muted-foreground leading-relaxed">{description}</p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};

export default ToolCard;
