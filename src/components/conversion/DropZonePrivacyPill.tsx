import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * DropZonePrivacyPill | shown adjacent to any file-drop UI to prove the
 * "processed in your browser" claim at the moment of loss aversion.
 *
 * Copy is deliberately concrete ("nothing uploaded") rather than the abstract
 * "private by default". Place inside or directly under the drop zone.
 */
interface Props {
  className?: string;
  compact?: boolean;
}

export default function DropZonePrivacyPill({ className, compact = false }: Props) {
  return (
    <div
      role="note"
      aria-label="Files are processed locally in your browser"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 text-success",
        compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs",
        "font-medium",
        className
      )}
    >
      <Lock className={cn(compact ? "h-3 w-3" : "h-3.5 w-3.5")} aria-hidden />
      <span>Processed in your browser | nothing is uploaded</span>
    </div>
  );
}
