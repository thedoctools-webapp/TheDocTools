// Small "Pro" indicator for premium tool surfaces.
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface Props {
  label?: string;
  className?: string;
}

export default function PremiumBadge({ label = "Pro", className }: Props) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "gap-1 border-primary/30 bg-primary/10 text-primary hover:bg-primary/15",
        className,
      )}
    >
      <Sparkles className="h-3 w-3" />
      {label}
    </Badge>
  );
}
