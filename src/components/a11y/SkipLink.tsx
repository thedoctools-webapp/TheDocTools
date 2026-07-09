// Wave G - Skip link. First tabbable element on every page. Jumps focus
// straight to the primary <main id="main"> landmark so keyboard users can
// bypass the global header + nav on every route.
import { cn } from "@/lib/utils";

interface SkipLinkProps {
  targetId?: string;
  className?: string;
  children?: React.ReactNode;
}

export function SkipLink({ targetId = "main", className, children = "Skip to content" }: SkipLinkProps) {
  return (
    <a
      href={`#${targetId}`}
      className={cn(
        "sr-only fixed left-4 top-4 z-[100] rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg",
        "focus-visible:not-sr-only focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      {children}
    </a>
  );
}

export default SkipLink;
